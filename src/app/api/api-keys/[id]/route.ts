import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
export async function DELETE(_: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const result = await prisma.apiKey.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!result.count) return Response.json({ error: "Clé introuvable ou déjà révoquée." }, { status: 404 });
  return Response.json({ ok: true });
}
