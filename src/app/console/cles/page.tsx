import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { DeveloperView } from "@/components/views/DeveloperView";
import { textesServeur } from "@/lib/langue";
import { T_CONSOLE } from "@/lib/textes/console";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await textesServeur(T_CONSOLE)).cles;
  return { title: t.meta, robots: { index: false, follow: false } };
}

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
  const t = (await textesServeur(T_CONSOLE)).cles;
  return (
    <ConsoleShell
      active="cles"
      titre={t.titre}
      sous={t.sous}
    >
      <DeveloperView />
    </ConsoleShell>
  );
}
