import { journal } from "@/lib/journal";
import { auth } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { appendOAuthResult } from "@/lib/oauth-rules";
import { issueAuthorizationCode, OAuthError, validateAuthorizationRequest } from "@/lib/oauth";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

export async function POST(request: Request) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(appUrl()).origin) return Response.json({ error: t.oauth.origine }, { status: 403 });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: t.oauth.sessionExpiree }, { status: 401 });
  // Seul endpoint OAuth encore non borné, alors qu'il émet un code
  // d'autorisation à chaque appel : `/token`, `/revoke` et `/userinfo` le sont.
  const verdict = rateLimit(`oauth-authorize:${session.user.id}`, 20, 60 * 60 * 1000);
  if (!verdict.ok) return tooManyRequests(verdict, t.oauth.tropDeDemandes);
  const form = await request.formData();
  const value = (name: string) => String(form.get(name) ?? "");
  const input = {
    clientId: value("client_id"), redirectUri: value("redirect_uri"), responseType: value("response_type"),
    codeChallenge: value("code_challenge"), codeChallengeMethod: value("code_challenge_method"), scope: value("scope"),
  };
  try {
    await validateAuthorizationRequest(input);
    if (value("decision") !== "allow") {
      return Response.redirect(appendOAuthResult(input.redirectUri, { error: "access_denied", state: value("state") || undefined }), 303);
    }
    const code = await issueAuthorizationCode({ ...input, userId: session.user.id });
    return Response.redirect(appendOAuthResult(input.redirectUri, { code, state: value("state") || undefined }), 303);
  } catch (error) {
    if (error instanceof OAuthError) {
      return Response.json({ error: error.code, error_description: error.message }, { status: error.status });
    }
    // Une panne de notre côté n'est pas une requête invalide : la dire telle
    // ferait conclure au client que son enregistrement est en cause.
    journal.erreur("Autorisation OAuth impossible", error);
    return Response.json(
      { error: "temporarily_unavailable", error_description: t.oauth.reessayer },
      { status: 503 },
    );
  }
}
