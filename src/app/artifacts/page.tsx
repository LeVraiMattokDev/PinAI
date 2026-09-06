import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ArtifactsView } from "@/components/views/ArtifactsView";

export default async function ArtifactsPage({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/artifacts");
  const { projectId } = await searchParams;
  const project = projectId ? await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id }, select: { id: true, name: true } }) : null;
  const artifacts = await prisma.artifact.findMany({ where: { userId: session.user.id, ...(project ? { projectId: project.id } : {}) }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, kind: true, content: true, updatedAt: true } });
  return <ArtifactsView scopeName={project?.name ?? null} scopeId={project?.id ?? null} initial={artifacts.map((a) => ({ ...a, kind: a.kind as "markdown" | "code" | "html" | "text", updatedAt: a.updatedAt.toISOString() }))} />;
}
