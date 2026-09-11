import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationsConnectees } from "@/components/parametres/ApplicationsConnectees";
import { auth } from "@/lib/auth";
import { FUSEAU } from "@/lib/dates";
import { listUserOAuthAuthorizations } from "@/lib/oauth";
import { c, f } from "@/lib/theme";

export const metadata: Metadata = { title: "Applications connectées" };
const date = new Intl.DateTimeFormat("fr-CH", { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" });
const relative = (value: Date) => new Intl.RelativeTimeFormat("fr", { numeric: "auto" }).format(-Math.max(0, Math.round((Date.now() - value.getTime()) / 86_400_000)), "day");

export default async function ApplicationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/parametres/applications");
  const authorizations = await listUserOAuthAuthorizations(session.user.id);
  return <main style={{ minHeight: "100vh", padding: "28px clamp(18px, 6vw, 80px)", background: c.paper, color: c.ink, fontFamily: f.sans }}><div style={{ maxWidth: 900, margin: "0 auto" }}><Link href="/parametres" style={{ display: "inline-block", marginBottom: 22, color: c.ink }}>← Retour aux paramètres</Link><ApplicationsConnectees initial={authorizations.map((authorization) => ({ id: authorization.id, name: authorization.application.name, scopes: authorization.scopes, connectedAt: date.format(authorization.createdAt), lastUsedAt: authorization.accessTokens[0]?.lastUsedAt ? relative(authorization.accessTokens[0].lastUsedAt) : null }))} /></div></main>;
}
