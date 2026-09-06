import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectDetailView } from "@/components/views/ProjectDetailView";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/projets");
  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, userId: session.user.id }, include: { files: { orderBy: { updatedAt: "desc" }, select: { id: true, name: true, mimeType: true, truncated: true, createdAt: true } }, conversations: { orderBy: { updatedAt: "desc" }, select: { id: true, title: true } } } });
  if (!project) notFound();
  return <ProjectDetailView project={{ id: project.id, name: project.name, instructions: project.instructions }} initialFiles={project.files.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() }))} conversations={project.conversations} />;
}
