import { authenticateApiPrincipal } from "@/lib/api-principal";
import { soldeDeCredits } from "@/lib/credits";
import { payeParCredits } from "@/lib/credits-rules";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { quotaFor } from "@/lib/usage";

/**
 * Ce qui reste, dans l'unité de la bourse qui paie.
 *
 * Un pourcentage pour le forfait — c'est ce que PinCode lit pour s'arrêter
 * avant de dépasser. Un solde en micro-euros pour les crédits, où un
 * pourcentage ne voudrait rien dire : il n'y a pas de plafond, seulement ce
 * qu'on a mis. Répondre le pourcentage du forfait à une clé qui se paie aux
 * crédits décrivait une réserve que ses appels n'entamaient pas.
 *
 * Les deux clés coexistent, et c'est la même forme que rend la génération.
 */
export async function GET(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la consultation de l'utilisation.", type: "permission_error" } }, { status: 403 });
  const limited = rateLimit(`usage:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.", "api");

  const entetes = { "Cache-Control": "private, no-store" };
  if (payeParCredits(principal.source, principal.kind)) {
    return Response.json({ remaining_percent: null, credits_remaining_micros: await soldeDeCredits(principal.userId), reset_at: null }, { headers: entetes });
  }
  const quota = await quotaFor(principal.userId);
  return Response.json({ remaining_percent: quota.unlimited ? null : Math.max(0, 100 - quota.percent), reset_at: quota.resetAt.toISOString() }, { headers: entetes });
}
