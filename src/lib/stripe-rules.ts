/**
 * Décisions de facturation pures, sans Prisma ni Stripe : elles portent
 * l'argent, et se testent donc sans base ni réseau.
 */

/** Statuts qui donnent droit au forfait. */
const ENTITLED = new Set(["active", "trialing", "past_due"]);

export function abonnementDonneDroit(status: string | null | undefined) {
  return Boolean(status && ENTITLED.has(status));
}

/**
 * Forfait à écrire sur le compte après un événement d'abonnement.
 *
 * Stripe interdit de modifier un prix : la console en archive un et en crée un
 * autre, et les abonnements en cours restent sur l'ancien. La correspondance
 * par prix échoue alors, et écraser `planId` avec `null` dégraderait au quota
 * gratuit quelqu'un qui paie toujours. Tant que le statut donne droit, on
 * conserve donc le forfait déjà en place plutôt que de le retirer.
 */
export function planIdApresAbonnement(entree: {
  /** Le statut Stripe donne-t-il droit au forfait ? */
  donneDroit: boolean;
  /** Forfait retrouvé par metadata puis par prix, s'il en reste un. */
  trouve: string | null;
  /** Forfait actuellement inscrit sur le compte. */
  actuel: string | null;
  /** Offre gratuite publique, pour un abonnement éteint. */
  gratuit: string | null;
}): { planId: string | null; conserve: boolean } {
  if (!entree.donneDroit) return { planId: entree.gratuit, conserve: false };
  if (entree.trouve) return { planId: entree.trouve, conserve: false };
  if (entree.actuel) return { planId: entree.actuel, conserve: true };
  return { planId: null, conserve: false };
}

/**
 * Quantités absolues à pousser dans les lignes d'abonnement Stripe.
 *
 * Stripe raisonne en quantité totale, jamais en delta : le calcul doit donc
 * partir du nombre de sièges réellement en base, verrouillé par l'appelant.
 */
export function quantitesDeSieges(
  siegesActuels: { planId: string }[],
  ajouts: { planId: string; quantity: number }[],
) {
  const total = new Map<string, number>();
  for (const siege of siegesActuels) {
    total.set(siege.planId, (total.get(siege.planId) ?? 0) + 1);
  }
  for (const ajout of ajouts) {
    total.set(ajout.planId, (total.get(ajout.planId) ?? 0) + ajout.quantity);
  }
  return total;
}
