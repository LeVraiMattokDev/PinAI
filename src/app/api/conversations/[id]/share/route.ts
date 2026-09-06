import { randomBytes } from "node:crypto";
import { currentUserId } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const conversation = await prisma.conversation.findFirst({ where: { id, userId }, select: { id: true } });
  if (!conversation) return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  const share = await prisma.conversationShare.upsert({
    where: { conversationId: id },
    create: { conversationId: id, token: randomBytes(24).toString("base64url") },
    update: { revokedAt: null },
  });
  return Response.json({ url: `${appUrl()}/partage/${share.token}` });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const owned = await prisma.conversation.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  await prisma.conversationShare.updateMany({ where: { conversationId: id }, data: { revokedAt: new Date() } });
  return Response.json({ ok: true });
}
