import { cache } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { TeamDashboard } from "@/components/views/TeamDashboard";

export const dynamic = "force-dynamic";

/** `cache()` déduplique l'appel entre `generateMetadata` et la page. */
const nomEquipe = cache(async (id: string) => {
  const organisation = await prisma.organization.findUnique({
    where: { id },
    select: { name: true },
  });
  return organisation?.name ?? null;
});

/**
 * L'onglet affichait « PinAI » pour toutes les équipes : impossible de
 * distinguer deux espaces ouverts côte à côte. Le nom n'est lu qu'après le
 * contrôle d'appartenance fait par la page ; il ne révèle donc rien à qui
 * n'est pas membre, et Next n'indexe pas ces pages (robots.txt).
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const session = await auth();
  if (!session?.user?.id) return { title: "Équipe" };
  const { id } = await params;
  try {
    await requireOrganizationRole(id, session.user.id);
  } catch {
    return { title: "Équipe" };
  }
  const nom = await nomEquipe(id);
  return {
    title: nom ? `${nom} · Équipes` : "Équipes",
    description: nom
      ? `Membres, sièges et connaissances de l'équipe ${nom}.`
      : "Votre espace d'équipe PinAI.",
  };
}
export default async function OrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;
  if (!session?.user?.id) redirect(`/connexion?next=/teams/${id}`);
  try { await requireOrganizationRole(id, session.user.id); } catch { redirect("/teams"); }
  return <TeamDashboard organizationId={id} />;
}
