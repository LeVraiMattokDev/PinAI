import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DeveloperView } from "@/components/views/DeveloperView";

// Sans ce bloc, l'onglet portait le titre par défaut du site — « PinAI » tout
// court — comme n'importe quelle autre page.
export const metadata: Metadata = {
  title: "Développeurs",
  description:
    "Vos clés d'API PinAI : création, autorisations et révocation. L'API partage le quota de votre compte.",
};
export const dynamic = "force-dynamic";
export default async function DevelopersPage() { const session = await auth(); if (!session?.user?.id) redirect("/connexion?next=/developpeurs"); return <div className="developer-page"><DeveloperView /></div>; }
