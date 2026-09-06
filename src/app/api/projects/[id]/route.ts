import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchInput = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  instructions: z.string().trim().max(12_000).optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).nullable().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = patchInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Projet invalide." }, { status: 400 });
  const { id } = await params;
  const updated = await prisma.project.updateMany({
    where: { id, userId },
    data: parsed.data,
  });
  if (updated.count === 0) return Response.json({ error: "Projet introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const deleted = await prisma.project.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return Response.json({ error: "Projet introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
