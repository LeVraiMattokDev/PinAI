import { authenticateApiPrincipal } from "@/lib/api-principal";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { availablePersonas, resolvePersona } from "@/lib/personas";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

/** Catalogue filtré côté serveur : aucun identifiant fournisseur ne sort. */
export async function GET(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la génération.", type: "permission_error" } }, { status: 403 });

  const limited = rateLimit(`models:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.");

  const entitlement = await resolveUserEntitlement(principal.userId);
  const [personas, defaultPersona] = await Promise.all([
    availablePersonas(entitlement.planId),
    resolvePersona(null, entitlement.planId),
  ]);

  return Response.json({
    object: "list",
    default_id: defaultPersona.slug,
    data: personas.map((persona) => ({
      // Le slug, pas le cuid : c'est ce qu'un développeur recopie dans son
      // code et relit six mois plus tard. Le cuid reste accepté à l'entrée,
      // il n'est simplement plus annoncé.
      id: persona.slug,
      object: "model",
      name: persona.name,
      description: persona.tagline ?? persona.description,
      available: true,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
