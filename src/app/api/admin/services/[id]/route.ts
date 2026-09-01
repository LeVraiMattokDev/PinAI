import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const schema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[a-z0-9-]+$/, "Le slug n'accepte que minuscules, chiffres et tirets."),
    name: z.string().trim().min(1).max(80),
    state: z.enum(["OPERATIONAL", "DEGRADED", "OUTAGE", "MAINTENANCE"]),
    uptime: z.string().trim().max(20).nullable(),
    position: z.number().int().min(0).max(999),
  })
  .partial();

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Service invalide." },
      { status: 400 }
    );
  }

  const { id } = await params;
  if (parsed.data.slug) {
    const clash = await prisma.service.findFirst({
      where: { slug: parsed.data.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.service.updateMany({
    where: { id },
    data: parsed.data,
  });
  if (updated.count === 0) {
    return Response.json({ error: "Service introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const deleted = await prisma.service.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Service introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ ok: true });
}
