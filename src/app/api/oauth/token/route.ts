import { journal } from "@/lib/journal";
import { exchangeAuthorizationCode, OAuthError, rotateRefreshToken } from "@/lib/oauth";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

export async function POST(request: Request) {
  const limited = rateLimit(`oauth-token:${clientIp(request)}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de tentatives OAuth.");
  const form = await request.formData();
  const value = (name: string) => String(form.get(name) ?? "");
  try {
    const grant = value("grant_type");
    const pair = grant === "authorization_code"
      ? await exchangeAuthorizationCode({ clientId: value("client_id"), code: value("code"), redirectUri: value("redirect_uri"), codeVerifier: value("code_verifier") })
      : grant === "refresh_token"
        ? await rotateRefreshToken({ clientId: value("client_id"), refreshToken: value("refresh_token") })
        : (() => { throw new OAuthError("invalid_request", "Grant OAuth non pris en charge."); })();
    return Response.json(pair, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
  } catch (error) {
    if (error instanceof OAuthError) {
      return Response.json({ error: error.code, error_description: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    }
    // Tout le reste — base injoignable, pool épuisé, timeout — n'est pas un
    // refus. Le déguiser en `invalid_grant` ferait supprimer son jeton de
    // rafraîchissement à chaque client conforme : trente secondes de panne
    // Postgres déconnecteraient durablement tout le parc PinCode.
    journal.erreur("Échange OAuth impossible", error);
    return Response.json(
      { error: "temporarily_unavailable", error_description: "Réessayez dans un instant." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
