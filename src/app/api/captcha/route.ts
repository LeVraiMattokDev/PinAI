import { nouveauDefi } from "@/lib/captcha";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { textesServeur } from "@/lib/langue";
import { T_AUTH_API } from "@/lib/textes/auth-api";

export const dynamic = "force-dynamic";

/** Un défi anti-robot, pour la connexion ou l'inscription. */
export async function GET(request: Request) {
  // Un défi ne coûte rien à poser, mais on n'en distribue pas à l'infini.
  const verdict = rateLimit(`captcha:${clientIp(request)}`, 60, 10 * 60 * 1000);
  if (!verdict.ok) return tooManyRequests(verdict, (await textesServeur(T_AUTH_API)).captchaPatience);
  return Response.json(nouveauDefi(), { headers: { "Cache-Control": "no-store" } });
}
