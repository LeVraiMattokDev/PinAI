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

/**
 * Le poids d'un assistant sur le volume, en cinq crans.
 *
 * Le coefficient brut ne se montre pas : entre 0,25 et 7, l'écart est tel
 * qu'une barre linéaire écraserait les trois assistants légers contre le bord
 * gauche et ne dirait plus rien. Cinq paliers se lisent d'un coup d'œil et
 * survivent à l'arrivée d'un modèle encore plus gourmand.
 */
export function niveauDeConsommation(coefficient: number): 1 | 2 | 3 | 4 | 5 {
  if (coefficient <= 0.3) return 1;
  if (coefficient <= 0.7) return 2;
  if (coefficient <= 1.5) return 3;
  if (coefficient <= 4) return 4;
  return 5;
}

/**
 * « ×4 » — ce que l'assistant consomme par rapport au plus sobre du catalogue.
 *
 * Rendu comme texte, arrondi : « ×4,4 » donnerait une fausse précision sur une
 * grandeur qui dépend déjà de la longueur des réponses.
 *
 * Toujours de la forme « ×N », y compris pour la référence : une mention plus
 * bavarde passait à la ligne dans la jauge et tassait la carte.
 */
export function multiplicateur(coefficient: number, leplusSobre: number): string {
  if (leplusSobre <= 0) return "—";
  return `×${Math.round(coefficient / leplusSobre)}`;
}

/**
 * L'identité envoyée au modèle, et les règles qui ne la quittent jamais.
 *
 * Le prompt propre d'un assistant **remplace** l'identité générale, et c'est
 * voulu : en pratique chacun en est une copie où le nom a été substitué —
 * « Tu t'appelles Bunny 1. C'est ton seul nom. ». Envoyer les deux ferait
 * partir deux noms contradictoires dans le même prompt, et le modèle
 * choisirait.
 *
 * Ce qui ne doit jamais disparaître, en revanche, repart systématiquement :
 * l'éditeur, l'interdiction de nommer le modèle qui sert la réponse et celle
 * de recracher ses instructions. Un assistant créé plus tard avec un prompt
 * bâclé garde donc ces garde-fous, sans qu'on ait à lui imposer un nom.
 */
export function identiteComposee(
  globale: string,
  propreALAssistant: string | null | undefined,
  invariables = "",
): string {
  const propre = propreALAssistant?.trim();
  // Sans prompt propre, l'identité générale porte déjà ces règles : les
  // répéter n'ajouterait que du bruit.
  if (!propre) return globale.trim();
  return [propre, invariables.trim()].filter(Boolean).join("\n\n");
}
