import { authenticateApiPrincipal } from "@/lib/api-principal";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { quotaFor } from "@/lib/usage";

/** The same personal allowance is used by chat, API and PinCode. */
export async function GET(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué." } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la consultation de l'utilisation." } }, { status: 403 });
  const limited = rateLimit(`usage:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.");
  const quota = await quotaFor(principal.userId);
  return Response.json({ remaining_percent: quota.unlimited ? null : Math.max(0, 100 - quota.percent), reset_at: quota.resetAt.toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
}
