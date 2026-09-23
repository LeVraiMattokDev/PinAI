import { authenticateApiPrincipal } from "@/lib/api-principal";
import { catalogueDeLAcces, modeleDuCatalogue } from "@/lib/api-catalogue";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

/** Catalogue filtré côté serveur : aucun identifiant fournisseur ne sort. */
export async function GET(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la génération.", type: "permission_error" } }, { status: 403 });

  const limited = rateLimit(`models:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.", "api");

  const { personas, parDefaut } = await catalogueDeLAcces(principal);
  return Response.json({
    object: "list",
    default_id: parDefaut,
    data: personas.map(modeleDuCatalogue),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
