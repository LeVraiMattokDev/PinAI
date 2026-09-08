import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DeveloperView } from "@/components/views/DeveloperView";
export const dynamic = "force-dynamic";
export default async function DevelopersPage() { const session = await auth(); if (!session?.user?.id) redirect("/connexion?next=/developpeurs"); return <div className="developer-page"><DeveloperView /></div>; }
