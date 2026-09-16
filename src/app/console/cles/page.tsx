import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { DeveloperView } from "@/components/views/DeveloperView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Clés API",
  robots: { index: false, follow: false },
};

/**
 * Les clés rejoignent la console.
 *
 * `/developpeurs` reste en place et redirige : des liens existent dans la
 * nature, et un signet cassé est une mauvaise façon d'annoncer un
 * déménagement.
 */
export default async function ClesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/console/cles");
  return (
    <ConsoleShell
      active="cles"
      titre="Clés API"
      sous="Une clé s'affiche une seule fois, à sa création. Elle porte les autorisations que vous lui donnez et rien de plus : une clé de génération ne lit pas votre profil."
    >
      <DeveloperView />
    </ConsoleShell>
  );
}
