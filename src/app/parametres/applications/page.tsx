import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationsConnectees } from "@/components/parametres/ApplicationsConnectees";
import { auth } from "@/lib/auth";
import { FUSEAU } from "@/lib/dates";
import { langue, textesServeur } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { listUserOAuthAuthorizations } from "@/lib/oauth";
import { T_PARAMETRES_PAGE } from "@/lib/textes/parametres";
import { c, f } from "@/lib/theme";

function relatif(value: Date, locale: string) {
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-Math.max(0, Math.round((Date.now() - value.getTime()) / 86_400_000)), "day");
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_PARAMETRES_PAGE)).titreApplications };
}

export default async function ApplicationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/parametres/applications");
  const authorizations = await listUserOAuthAuthorizations(session.user.id);
  const t = await textesServeur(T_PARAMETRES_PAGE);
  const locale = localeIntl(await langue());
  const date = new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" });
  return <main style={{ minHeight: "100vh", padding: "28px clamp(18px, 6vw, 80px)", background: c.paper, color: c.ink, fontFamily: f.sans }}><div style={{ maxWidth: 900, margin: "0 auto" }}><Link href="/parametres" style={{ display: "inline-block", marginBottom: 22, color: c.ink }}>{t.retourParametres}</Link><ApplicationsConnectees initial={authorizations.map((authorization) => ({ id: authorization.id, name: authorization.application.name, scopes: authorization.scopes, connectedAt: date.format(authorization.createdAt), lastUsedAt: authorization.accessTokens[0]?.lastUsedAt ? relatif(authorization.accessTokens[0].lastUsedAt, locale) : null }))} /></div></main>;
}
