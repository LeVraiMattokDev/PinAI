import { auth } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { appendOAuthResult } from "@/lib/oauth-rules";
import { issueAuthorizationCode, OAuthError, validateAuthorizationRequest } from "@/lib/oauth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(appUrl()).origin) return Response.json({ error: "Origine invalide." }, { status: 403 });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Session expirée." }, { status: 401 });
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
    const oauth = error instanceof OAuthError ? error : new OAuthError("invalid_request", "Autorisation impossible.");
    return Response.json({ error: oauth.code, error_description: oauth.message }, { status: oauth.status });
  }
}
