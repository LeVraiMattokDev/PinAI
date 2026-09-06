import { auth } from "@/lib/auth";
import { MAX_OCTETS, extraireTexte, genreDuFichier } from "@/lib/documents";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

const MAX_PROJECT_FILES = 12;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { id, userId: session.user.id },
    include: { files: { orderBy: { updatedAt: "desc" }, select: { id: true, name: true, mimeType: true, truncated: true, createdAt: true } } },
  });
  if (!project) return Response.json({ error: "Projet introuvable." }, { status: 404 });
  return Response.json({ files: project.files });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const limit = rateLimit(`project-files:${session.user.id}`, 12, 60_000);
  if (!limit.ok) return tooManyRequests(limit, "Trop de fichiers d'affilée.");
  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, userId: session.user.id }, select: { id: true, _count: { select: { files: true } } } });
  if (!project) return Response.json({ error: "Projet introuvable." }, { status: 404 });
  if (project._count.files >= MAX_PROJECT_FILES) return Response.json({ error: `Un projet accepte ${MAX_PROJECT_FILES} fichiers au maximum.` }, { status: 422 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
  if (file.size > MAX_OCTETS) return Response.json({ error: "Fichier trop volumineux." }, { status: 413 });
  if (!genreDuFichier(file.name, file.type)) return Response.json({ error: "Format de fichier non pris en charge." }, { status: 415 });
  const parsed = await extraireTexte(file.name, file.type, await file.arrayBuffer()).catch(() => null);
  if (!parsed?.texte.trim()) return Response.json({ error: "Le fichier ne contient aucun texte lisible." }, { status: 422 });
  const saved = await prisma.projectFile.create({
    data: { projectId: project.id, name: file.name.slice(0, 200), mimeType: file.type || null, content: parsed.texte, truncated: parsed.tronque },
    select: { id: true, name: true, mimeType: true, truncated: true, createdAt: true },
  });
  await prisma.project.update({ where: { id: project.id }, data: { updatedAt: new Date() } });
  return Response.json({ file: saved }, { status: 201 });
}
