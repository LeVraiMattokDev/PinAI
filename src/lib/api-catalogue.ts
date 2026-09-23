import type { ApiPrincipal } from "@/lib/api-principal";
import { payeParCredits } from "@/lib/credits-rules";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { availablePersonas, resolvePersona } from "@/lib/personas";
import { designe } from "@/lib/personas-rules";

/**
 * Le catalogue d'un accès, partagé par `/v1/models` et `/v1/models/{id}`.
 *
 * Il doit décrire ce que `/v1/responses` acceptera, sinon il ment : une clé
 * API se paie aux crédits et un assistant sans tarif lui est refusé, alors
 * qu'il reste appelable avec une connexion au compte PinAI dans PinCode. Le
 * filtre suit le type d'accès, comme la génération.
 */
export async function catalogueDeLAcces(principal: ApiPrincipal) {
  const entitlement = await resolveUserEntitlement(principal.userId);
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
  return { personas, parDefaut };
}

type PersonaPublique = Awaited<ReturnType<typeof catalogueDeLAcces>>["personas"][number];

/**
 * Un assistant sous la forme d'un modèle OpenAI.
 *
 * Le slug, pas le cuid : c'est ce qu'un développeur recopie dans son code et
 * relit six mois plus tard. `owned_by` est exigé par certains clients typés,
 * qui rejettent la liste entière s'il manque.
 */
export function modeleDuCatalogue(persona: PersonaPublique) {
  return {
    id: persona.slug,
    object: "model",
    owned_by: "pinstudio",
    name: persona.name,
    description: persona.tagline ?? persona.description,
    available: true,
  };
}

/** L'assistant désigné par son slug, ou par le cuid qu'une ancienne session a gardé. */
export function trouverDansLeCatalogue(personas: PersonaPublique[], identifiant: string) {
  return personas.find((persona) => designe(persona, identifiant)) ?? null;
}
