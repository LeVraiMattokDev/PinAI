/**
 * Quel assistant sert une conversation.
 *
 * Règle pure, séparée de `personas.ts` parce qu'elle se teste sans base ni
 * cache — même découpage que `oauth-rules` ou `organization-billing-rules`.
 */

/** Ce qu'il faut savoir d'un assistant pour le choisir. */
export type Candidat = {
  id: string;
  isDefault: boolean;
  allowedPlanIds: string[];
};

/** Un assistant sans restriction est ouvert à tous, y compris sans forfait. */
export function autorise(
  persona: { allowedPlanIds: string[] },
  planId: string | null
) {
  if (persona.allowedPlanIds.length === 0) return true;
  return planId !== null && persona.allowedPlanIds.includes(planId);
}

/**
 * L'ordre compte, et se lit de haut en bas : ce que l'utilisateur a demandé
 * l'emporte sur ce que son forfait propose, qui l'emporte sur le défaut de
 * l'installation, qui l'emporte sur « le premier qui convient ». On ne lève
 * jamais d'erreur — un assistant supprimé, devenu privé ou sorti du forfait ne
 * doit pas empêcher d'écrire.
 *
 * La désignation par le forfait vaut autorisation. Choisir Rabbit 1 comme
 * assistant d'accueil du forfait Pro en oubliant de cocher Pro dans les
 * forfaits autorisés de Rabbit 1 est une étourderie de console, pas une
 * volonté d'interdire ; l'ignorer donnerait un réglage qui n'agit pas —
 * exactement le défaut qu'on corrige ici. La console signale l'incohérence de
 * son côté, là où quelqu'un peut la voir et la réparer.
 */
export function choisirAssistant<T extends Candidat>(
  personas: T[],
  demande: string | null,
  planId: string | null,
  defautDuForfait: string | null
): T | null {
  return (
    personas.find((p) => p.id === demande && autorise(p, planId)) ??
    personas.find((p) => p.id === defautDuForfait) ??
    personas.find((p) => p.isDefault && autorise(p, planId)) ??
    personas.find((p) => autorise(p, planId)) ??
    null
  );
}
