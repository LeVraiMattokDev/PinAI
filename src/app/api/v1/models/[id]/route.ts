import { authenticateApiPrincipal } from "@/lib/api-principal";
import { catalogueDeLAcces, modeleDuCatalogue, trouverDansLeCatalogue } from "@/lib/api-catalogue";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

type Params = { params: Promise<{ id: string }> };

/**
 * Un seul assistant du catalogue.
 *
 * Les bibliothèques OpenAI l'appellent pour vérifier un nom de modèle avant
 * la première génération ; sans cette route, elles recevaient un 404 sur un
 * assistant pourtant appelable. La même limite de débit que la liste
 * s'applique : c'est la même lecture.
 */
export async function GET(request: Request, { params }: Params) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la génération.", type: "permission_error" } }, { status: 403 });

  const limited = rateLimit(`models:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.", "api");

  const { id } = await params;
  const { personas } = await catalogueDeLAcces(principal);
  const persona = trouverDansLeCatalogue(personas, id);
  if (!persona) {
    return Response.json({ error: { message: "Cet assistant n'existe pas, ou n'est pas ouvert à cet accès. Les assistants appelables sont listés par GET /api/v1/models.", type: "model_unavailable", param: "model" } }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  return Response.json(modeleDuCatalogue(persona), { headers: { "Cache-Control": "private, no-store" } });
}
