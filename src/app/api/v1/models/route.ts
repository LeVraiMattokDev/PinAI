import { authenticateApiPrincipal } from "@/lib/api-principal";
import { payeParCredits } from "@/lib/credits-rules";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { availablePersonas, resolvePersona } from "@/lib/personas";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

/** Catalogue filtré côté serveur : aucun identifiant fournisseur ne sort. */
export async function GET(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la génération.", type: "permission_error" } }, { status: 403 });

  const limited = rateLimit(`models:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.", "api");

  const entitlement = await resolveUserEntitlement(principal.userId);
  // Le catalogue doit décrire ce que `/v1/responses` acceptera, sinon il ment :
  // une clé API se paie aux crédits et un assistant sans tarif lui est refusé,
  // alors qu'il reste appelable avec une connexion au compte PinAI dans
  // PinCode. Le filtre suit le type d'accès, comme la génération.
  const auxCredits = payeParCredits(principal.source, principal.kind);
  const [personas, defaultPersona] = await Promise.all([
    availablePersonas(entitlement.planId, { tarifesSeulement: auxCredits }),
    resolvePersona(null, entitlement.planId),
  ]);
  // L'assistant d'accueil du forfait peut ne pas être ouvert à l'API : annoncer
  // un `default_id` absent de la liste enverrait tout client qui l'écoute dans
  // un refus. On retombe sur le premier appelable, et sur rien s'il n'y en a pas.
  const parDefaut = personas.some((persona) => persona.slug === defaultPersona.slug)
    ? defaultPersona.slug
    : personas[0]?.slug ?? null;

  return Response.json({
    object: "list",
    default_id: parDefaut,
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
