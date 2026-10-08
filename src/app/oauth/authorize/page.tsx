import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { validateAuthorizationRequest } from "@/lib/oauth";
import { c, f } from "@/lib/theme";
import { textesServeur } from "@/lib/langue";
import { T_OAUTH_AUTORISATION } from "@/lib/textes/oauth-autorisation";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_OAUTH_AUTORISATION)).metaTitre };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (value: string | string[] | undefined) => typeof value === "string" ? value : "";

export default async function OAuthAuthorizePage({ searchParams }: Props) {
  const params = await searchParams;
  const t = await textesServeur(T_OAUTH_AUTORISATION);
  const input = {
    clientId: one(params.client_id),
    redirectUri: one(params.redirect_uri),
    responseType: one(params.response_type),
    codeChallenge: one(params.code_challenge),
    codeChallengeMethod: one(params.code_challenge_method),
    scope: one(params.scope),
  };
  let checked: Awaited<ReturnType<typeof validateAuthorizationRequest>>;
  try {
    checked = await validateAuthorizationRequest(input);
  } catch {
    return <OAuthProblem titre={t.impossibleTitre} message={t.demandeInvalide} retour={t.retour} />;
  }

  const session = await auth();
  if (!session?.user?.id) {
    const next = `/oauth/authorize?${new URLSearchParams({
      client_id: input.clientId,
      redirect_uri: input.redirectUri,
      response_type: input.responseType,
      code_challenge: input.codeChallenge,
      code_challenge_method: input.codeChallengeMethod,
      scope: input.scope,
      ...(one(params.state) ? { state: one(params.state) } : {}),
    })}`;
    redirect(`/connexion?next=${encodeURIComponent(next)}`);
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: c.paper, color: c.ink, fontFamily: f.sans }}>
      <section style={{ width: "min(560px, 100%)", padding: 28, border: `1px solid ${c.edge}`, borderRadius: 18, background: c.card, boxShadow: c.ombre }}>
        <p style={{ margin: "0 0 6px", color: c.faint, fontSize: 13 }}>{t.surtitre}</p>
        <h1 style={{ margin: 0, fontFamily: f.titre, fontSize: 34, fontWeight: 500 }}>{t.autoriserNom(checked.application.name)}</h1>
        <p style={{ color: c.muted }}>{t.connecteEnTantQue}<strong>{session.user.email}</strong>{t.demande}</p>
        <ul style={{ paddingLeft: 22, lineHeight: 1.7 }}>
          {checked.scopes.map((scope) => <li key={scope}>{t.portees[scope] ?? scope}</li>)}
        </ul>
        <p style={{ padding: 12, background: c.sand, borderRadius: 10, fontSize: 13, color: c.muted }}>
          {t.rassurance}
        </p>
        <form action="/api/oauth/authorize" method="post" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 20 }}>
          {Object.entries({
            client_id: input.clientId,
            redirect_uri: input.redirectUri,
            response_type: input.responseType,
            code_challenge: input.codeChallenge,
            code_challenge_method: input.codeChallengeMethod,
            scope: input.scope,
            state: one(params.state),
          }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          <button name="decision" value="allow" style={{ flex: 1, padding: "11px 16px", border: `1px solid ${c.edge}`, borderRadius: 10, background: c.accentDeep, color: "white", fontWeight: 700, cursor: "pointer" }}>{t.autoriser}</button>
          <button name="decision" value="deny" style={{ padding: "11px 16px", border: `1px solid ${c.edge}`, borderRadius: 10, background: c.card, color: c.ink, fontWeight: 600, cursor: "pointer" }}>{t.refuser}</button>
        </form>
      </section>
    </main>
  );
}

function OAuthProblem({ titre, message, retour }: { titre: string; message: string; retour: string }) {
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: c.paper, color: c.ink, fontFamily: f.sans }}><section style={{ maxWidth: 520, padding: 28, border: `1px solid ${c.edge}`, borderRadius: 18, background: c.card }}><h1 style={{ fontFamily: f.titre }}>{titre}</h1><p>{message}</p><Link href="/" style={{ color: c.ink }}>{retour}</Link></section></main>;
}
