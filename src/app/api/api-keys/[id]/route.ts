import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_API_CONSOLE } from "@/lib/textes/api-console";

type Context = { params: Promise<{ id: string }> };
export async function DELETE(_: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).nonConnecte }, { status: 401 });
  const { id } = await params;
  const result = await prisma.apiKey.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!result.count) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).cleIntrouvable }, { status: 404 });
  return Response.json({ ok: true });
}
