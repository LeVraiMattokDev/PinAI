/**
 * L'effort de réflexion demandé au modèle.
 *
 * Les modèles de raisonnement produisent un brouillon avant de répondre. Ce
 * brouillon se facture comme le reste et n'est jamais montré : sur une
 * question courante, il coûte plus qu'il ne rapporte. Baisser l'effort rend
 * les réponses plus rapides et moins chères ; le remonter n'a de sens que sur
 * un assistant qu'on destine aux questions difficiles.
 *
 * `auto` ne transmet rien au fournisseur, qui applique alors son propre
 * réglage. C'est le comportement d'avant ce réglage, et il reste le défaut :
 * un modèle qui n'accepte pas la consigne ne doit pas cesser de répondre
 * parce qu'on a ajouté un champ dans une console.
 *
 * Pur et sans dépendance : la console y lit ses libellés, la route d'appel la
 * valeur qu'elle transmet.
 */

export const EFFORTS = ["auto", "minimal", "low", "medium", "high"] as const;

export type Effort = (typeof EFFORTS)[number];

/** Ce que la console affiche, dans l'ordre du moins coûteux au plus coûteux. */
export const LIBELLES_EFFORT: Record<Effort, string> = {
  auto: "Laisser le fournisseur décider",
  minimal: "Minimal — le moins de réflexion possible",
  low: "Faible — répond vite, réfléchit peu",
  medium: "Moyen",
  high: "Élevé — réfléchit longuement, consomme plus",
};

export function estEffort(valeur: unknown): valeur is Effort {
  return (
    typeof valeur === "string" && (EFFORTS as readonly string[]).includes(valeur)
  );
}

/**
 * Le réglage à transmettre au fournisseur, ou null pour ne rien transmettre.
 *
 * Une valeur inconnue — un document écrit à la main, un ancien enregistrement
 * — vaut `auto` : on préfère laisser le fournisseur décider plutôt que de lui
 * envoyer un mot qu'il refusera.
 */
export function effortDemande(valeur: unknown): Exclude<Effort, "auto"> | null {
  if (!estEffort(valeur) || valeur === "auto") return null;
  return valeur;
}
