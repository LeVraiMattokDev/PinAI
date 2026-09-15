import { revalidateTag } from "next/cache";
import { personaSchema } from "@/app/api/admin/personas/route";
import { requireAdmin } from "@/lib/admin";
import { champsRecus } from "@/lib/champs-recus";
import { TAGS } from "@/lib/cache";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const brut = await request.json().catch(() => null);
  const parsed = personaSchema.partial().safeParse(brut);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Assistant invalide." },
      { status: 400 }
    );
  }

  const champs = champsRecus(parsed.data, brut);

  const { id } = await params;
  if (champs.slug) {
    const clash = await prisma.persona.findFirst({
      where: { slug: champs.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${champs.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  if (champs.isDefault) {
    await prisma.persona.updateMany({
      where: { NOT: { id } },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.persona.updateMany({
    where: { id },
    data: champs,
  });
  if (updated.count === 0) {
    return Response.json({ error: "Assistant introuvable." }, { status: 404 });
  }

  revalidateTag(TAGS.personas, { expire: 0 });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  // Les conversations menées avec cet assistant ne sont pas supprimées : leur
  // lien passe simplement à null (onDelete: SetNull).
  const deleted = await prisma.persona.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Assistant introuvable." }, { status: 404 });
  }

  revalidateTag(TAGS.personas, { expire: 0 });
  return Response.json({ ok: true });
}
