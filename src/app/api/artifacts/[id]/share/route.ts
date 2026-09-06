import { randomBytes } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const artifact = await prisma.artifact.findFirst({ where: { id, userId }, select: { id: true } });
  if (!artifact) return Response.json({ error: "Artifact introuvable." }, { status: 404 });
  const share = await prisma.artifactShare.upsert({ where: { artifactId: id }, create: { artifactId: id, token: randomBytes(24).toString("base64url") }, update: { revokedAt: null } });
  return Response.json({ url: `${appUrl()}/artifact/${share.token}` });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  const owned = await prisma.artifact.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) return Response.json({ error: "Artifact introuvable." }, { status: 404 });
  await prisma.artifactShare.updateMany({ where: { artifactId: id }, data: { revokedAt: new Date() } });
  return Response.json({ ok: true });
}
