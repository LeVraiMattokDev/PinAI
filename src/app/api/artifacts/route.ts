import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const input = z.object({
  title: z.string().trim().min(1).max(120),
  kind: z.enum(["markdown", "code", "html", "text"]).default("markdown"),
  content: z.string().max(200_000),
  projectId: z.string().min(1).nullable().optional(),
  conversationId: z.string().min(1).nullable().optional(),
});

export async function GET(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const projectId = new URL(request.url).searchParams.get("projectId");
  const artifacts = await prisma.artifact.findMany({
    where: { userId, ...(projectId ? { projectId } : {}) },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, kind: true, content: true, projectId: true, conversationId: true, updatedAt: true },
  });
  return Response.json({ artifacts });
}

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Artifact invalide." }, { status: 400 });
  const { projectId, conversationId, ...data } = parsed.data;
  if (projectId && !await prisma.project.findFirst({ where: { id: projectId, userId }, select: { id: true } })) {
    return Response.json({ error: "Projet introuvable." }, { status: 404 });
  }
  if (conversationId && !await prisma.conversation.findFirst({ where: { id: conversationId, userId }, select: { id: true } })) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }
  const artifact = await prisma.artifact.create({ data: { userId, projectId: projectId ?? null, conversationId: conversationId ?? null, ...data } });
  if (projectId) await prisma.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
  return Response.json({ artifact }, { status: 201 });
}
