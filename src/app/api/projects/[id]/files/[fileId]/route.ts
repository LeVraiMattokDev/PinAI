import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id, fileId } = await params;
  const deleted = await prisma.projectFile.deleteMany({ where: { id: fileId, projectId: id, project: { userId } } });
  if (!deleted.count) return Response.json({ error: "Fichier introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
