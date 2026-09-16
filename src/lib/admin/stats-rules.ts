/**
 * Les deux calculs des statistiques qui peuvent se tromper en silence.
 *
 * Séparés de `stats.ts`, qui parle à la base : ici tout est pur, donc testable
 * — et un revenu faux ne se remarque pas en regardant un tableau de bord.
 */

export type Variation = {
  actuel: number;
  precedent: number;
  /** Pourcentage arrondi, ou null si la période précédente était vide. */
  pourcent: number | null;
};

/**
 * Deux périodes comparables.
 *
 * Partir de zéro n'est pas une progression mesurable : on rend `null` plutôt
 * qu'un pourcentage infini, et l'interface affiche alors le total seul.
 */
export function variation(actuel: number, precedent: number): Variation {
  return {
    actuel,
    precedent,
    pourcent:
      precedent === 0
        ? null
        : Math.round(((actuel - precedent) / precedent) * 100),
  };
}

export type TarifDuForfait = {
  priceMonthlyCents: number;
  /** Déjà exprimé par mois, pour quelqu'un qui paie à l'année. */
  priceYearlyCents: number | null;
  stripePriceYearly: string | null;
};

/**
 * Ce qu'un abonnement rapporte par mois.
 *
 * Le prix annuel du forfait est déjà mensualisé : on le préfère au prix
 * mensuel dès que l'abonnement porte l'identifiant du prix annuel. Sans cette
 * distinction, on surestimerait le revenu de tous ceux qui paient à l'année —
 * précisément ceux à qui on a consenti une remise.
 */
export function mensualise(priceId: string, plan: TarifDuForfait): number {
  return plan.stripePriceYearly === priceId && plan.priceYearlyCents !== null
    ? plan.priceYearlyCents
    : plan.priceMonthlyCents;
}

/**
 * Un abonnement Stripe qui rapporte encore.
 *
 * `past_due` en fait partie : la facture est émise et l'accès est ouvert, le
 * revenu est simplement incertain — d'où le compteur séparé dans la console.
 * `canceled`, `incomplete` et `unpaid` ne rapportent plus rien.
 */
export function rapporte(status: string): boolean {
  return status === "active" || status === "trialing" || status === "past_due";
}

/**
 * Quelle part du volume le modèle a rédigée, en pourcentage.
 *
 * Le total de jetons ne dit pas ce que coûte une installation : un jeton de
 * sortie se paie trois à cinq fois le prix d'un jeton d'entrée. Deux mois au
 * même total n'ont donc pas la même facture, et c'est ce déplacement-là qu'on
 * veut voir bouger dans la console.
 *
 * Un mois sans aucun jeton rend 0 plutôt qu'une division par zéro : il n'y a
 * pas de part à montrer, et « 0 % » se lit correctement à côté d'un total nul.
 */
export function partSortie(entree: number, sortie: number): number {
  const total = entree + sortie;
  if (total <= 0) return 0;
  return Math.round((sortie / total) * 100);
}
