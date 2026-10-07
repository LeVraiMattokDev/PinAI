/**
 * Ce que PinAI exige des fournisseurs auxquels OpenRouter transmet les
 * conversations.
 *
 * Par défaut, OpenRouter route vers n'importe quel fournisseur du modèle,
 * y compris ceux qui conservent les requêtes ou s'en servent pour
 * entraîner. La page Tarifs promet pourtant que vos conversations ne servent
 * jamais à entraîner une IA : sans ces deux réglages, la promesse dépendait
 * du fournisseur tiré au sort.
 *
 * - `data_collection: "deny"` écarte les fournisseurs qui stockent les données ;
 * - `zdr: true` ne garde que les endpoints « zéro conservation ».
 *
 * Un modèle sans aucun endpoint de ce type répond 404 : c'est voulu, une
 * conversation ne part pas chez un fournisseur qui la garderait.
 * `npm run openrouter:zdr` vérifie les assistants avant que cela n'arrive.
 */
export function preferencesFournisseur(impose: string | null | undefined) {
  return {
    ...(impose ? { only: [impose], allow_fallbacks: false } : {}),
    data_collection: "deny" as const,
    zdr: true,
  };
}

/** Un endpoint tel que le liste `GET /api/v1/endpoints/zdr`. */
export type EndpointZdr = { model_id: string; provider_name: string; tag?: string };

/**
 * Les fournisseurs « zéro conservation » d'un modèle, en tenant compte d'un
 * fournisseur imposé par l'assistant. Une liste vide : l'assistant ne
 * répondra plus.
 */
export function fournisseursZdr(
  modele: string,
  impose: string | null | undefined,
  endpoints: EndpointZdr[],
): string[] {
  const nom = (s: string) => s.trim().toLowerCase();
  const duModele = endpoints.filter((e) => e.model_id === modele);
  const retenus = impose
    ? duModele.filter((e) => [e.provider_name, e.tag ?? ""].some((v) => nom(v) === nom(impose) || nom(v).startsWith(`${nom(impose)}/`)))
    : duModele;
  return [...new Set(retenus.map((e) => e.provider_name))];
}
