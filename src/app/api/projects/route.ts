import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const input = z.object({
  name: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(12_000).optional().default(""),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
});

/** Projets de l'utilisateur, avec leurs compteurs utiles à la bibliothèque. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const projects = await prisma.project.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { conversations: true, files: true, artifacts: true } } },
  });
  return Response.json({ projects });
}

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Projet invalide." },
      { status: 400 },
    );
  }
  const project = await prisma.project.create({ data: { userId, ...parsed.data } });
  return Response.json({ project }, { status: 201 });
}
