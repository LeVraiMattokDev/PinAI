import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const input = z.object({ title: z.string().trim().min(1).max(120).optional(), content: z.string().max(200_000).optional(), kind: z.enum(["markdown", "code", "html", "text"]).optional() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Artifact invalide." }, { status: 400 });
  const { id } = await params;
  const updated = await prisma.artifact.updateMany({ where: { id, userId }, data: parsed.data });
  if (!updated.count) return Response.json({ error: "Artifact introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const deleted = await prisma.artifact.deleteMany({ where: { id, userId } });
  if (!deleted.count) return Response.json({ error: "Artifact introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
