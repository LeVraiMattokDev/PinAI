import { revalidateTag } from "next/cache";
import { personaSchema } from "@/lib/admin/persona-schema";
import { requireAdmin } from "@/lib/admin";
import { TAGS } from "@/lib/cache";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const personas = await prisma.persona.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  return Response.json({ personas });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = personaSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Assistant invalide." },
      { status: 400 }
    );
  }

  const clash = await prisma.persona.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (clash) {
    return Response.json(
      { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
      { status: 409 }
    );
  }

  // Un seul assistant par défaut : le nouveau détrône l'ancien. Dans une
  // transaction, sinon une création refusée après le détrônement laisserait
  // l'installation sans aucun assistant par défaut.
  const persona = await prisma.$transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx.persona.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.persona.create({ data: parsed.data });
  });
  revalidateTag(TAGS.personas, { expire: 0 });
  return Response.json({ persona }, { status: 201 });
}
