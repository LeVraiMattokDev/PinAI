import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ArchivesView } from "@/components/views/ArchivesView";

export default async function ArchivesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/archives");
  const rows = await prisma.conversation.findMany({ where: { userId: session.user.id, archivedAt: { not: null } }, orderBy: { archivedAt: "desc" }, select: { id: true, title: true } });
  return <ArchivesView initial={rows} />;
}
