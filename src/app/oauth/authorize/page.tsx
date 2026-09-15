import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { validateAuthorizationRequest } from "@/lib/oauth";
import { c, f } from "@/lib/theme";

export const metadata: Metadata = { title: "Autoriser une application" };

const scopeLabels: Record<string, string> = {
  "ai.generate": "Utiliser votre abonnement PinAI pour générer des réponses",
  "profile.read": "Lire votre nom et votre adresse e-mail",
  "team.read": "Voir les équipes auxquelles vous appartenez",
  "team_knowledge.read": "Consulter les connaissances internes des équipes autorisées",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (value: string | string[] | undefined) => typeof value === "string" ? value : "";

export default async function OAuthAuthorizePage({ searchParams }: Props) {
  const params = await searchParams;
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
    return <OAuthProblem message="Cette demande d'autorisation est invalide. Relancez PinCode depuis votre terminal." />;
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
      <section style={{ width: "min(560px, 100%)", padding: 28, border: `2px solid ${c.ink}`, borderRadius: 18, background: c.card, boxShadow: `8px 8px 0 ${c.ink}` }}>
        <p style={{ margin: "0 0 6px", color: c.faint, fontSize: 13 }}>APPLICATION CONNECTÉE</p>
        <h1 style={{ margin: 0, fontFamily: f.serif, fontSize: 34, fontWeight: 500 }}>Autoriser {checked.application.name}</h1>
        <p style={{ color: c.muted }}>Connecté en tant que <strong>{session.user.email}</strong>. Cette application demande :</p>
        <ul style={{ paddingLeft: 22, lineHeight: 1.7 }}>
          {checked.scopes.map((scope) => <li key={scope}>{scopeLabels[scope] ?? scope}</li>)}
        </ul>
        <p style={{ padding: 12, background: c.sand, borderRadius: 10, fontSize: 13, color: c.muted }}>
          PinCode ne reçoit jamais votre mot de passe. Vous pourrez révoquer cet accès depuis vos paramètres.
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
          <button name="decision" value="allow" style={{ flex: 1, padding: "11px 16px", border: `2px solid ${c.ink}`, borderRadius: 10, background: c.accentDeep, color: "white", fontWeight: 700, cursor: "pointer" }}>Autoriser</button>
          <button name="decision" value="deny" style={{ padding: "11px 16px", border: `2px solid ${c.ink}`, borderRadius: 10, background: c.card, color: c.ink, fontWeight: 600, cursor: "pointer" }}>Refuser</button>
        </form>
      </section>
    </main>
  );
}

function OAuthProblem({ message }: { message: string }) {
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: c.paper, color: c.ink, fontFamily: f.sans }}><section style={{ maxWidth: 520, padding: 28, border: `2px solid ${c.ink}`, borderRadius: 18, background: c.card }}><h1 style={{ fontFamily: f.serif }}>Connexion impossible</h1><p>{message}</p><Link href="/" style={{ color: c.ink }}>Retour à PinAI</Link></section></main>;
}
