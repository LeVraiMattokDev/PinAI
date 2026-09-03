/**
 * Le calcul d'une remise, et les bornes qu'on lui impose.
 *
 * Pur et sans dépendance : le même code sert à afficher le prix barré sur la
 * page Tarifs et à décider ce que Stripe encaisse. Les deux doivent tomber
 * sur le même nombre — un encadré qui annonce 30 % pendant que la facture en
 * retire 20 est pire que pas de remise du tout.
 */

/** Au-delà, ce n'est plus une remise étudiante mais un cadeau. */
export const REMISE_MAX = 90;

export function remiseValide(pourcentage: number): boolean {
  return Number.isFinite(pourcentage) && pourcentage > 0 && pourcentage <= REMISE_MAX;
}

/**
 * Applique une remise à un montant en centimes.
 *
 * L'arrondi est au plus proche, comme celui de Stripe : 1 200 centimes moins
 * 30 % font 840 des deux côtés. On travaille en centimes de bout en bout,
 * sans jamais repasser par des francs à virgule — 12 × 0,7 vaut
 * 8,399999999999999 en flottant, et le prix affiché ne serait pas celui
 * facturé.
 */
export function prixRemise(centimes: number, pourcentage: number): number {
  if (!remiseValide(pourcentage)) return centimes;
  return Math.round((centimes * (100 - pourcentage)) / 100);
}
