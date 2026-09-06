import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectsView } from "@/components/views/ProjectsView";

export default async function ProjectsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/projets");
  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { conversations: true, files: true, artifacts: true } } },
  });
  return <ProjectsView initial={projects.map((project) => ({
    id: project.id, name: project.name, instructions: project.instructions, color: project.color,
    conversations: project._count.conversations, files: project._count.files, artifacts: project._count.artifacts,
  }))} />;
}
