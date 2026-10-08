import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/lib/auth";
import { ConnexionView } from "@/components/views/ConnexionView";
import { metaPage } from "@/lib/metadonnees";
import { textesServeur } from "@/lib/langue";
import { T_CONNEXION } from "@/lib/textes/connexion";

export async function generateMetadata(): Promise<Metadata> {
  const t = await textesServeur(T_CONNEXION);
  return metaPage(t.metaTitre, t.metaDescription, "/connexion");
}

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const session = await auth();
  const { mode, next } = await searchParams;

  // Une redirection ne doit pouvoir viser que l'application elle-même.
  const target = next?.startsWith("/") && !next.startsWith("//") ? next : "/chat";
  if (session?.user?.id) redirect(target);

  return (
    <ConnexionView
      startSignup={mode === "signup"}
      googleEnabled={googleEnabled}
      next={target}
    />
  );
}
