/**
 * Le quota exprimé en argent.
 *
 * Jusqu'ici un quota était un nombre de jetons pondérés par un coefficient
 * réglé à la main. Ce coefficient devinait le rapport entre entrée et sortie,
 * et un même quota pouvait coûter du simple au double selon que les gens
 * collaient des documents ou demandaient des dissertations. OpenRouter renvoie
 * le coût réel de chaque appel : on le compte, et le quota devient un budget.
 *
 * Tout ici est en **micro-dollars** — millionièmes de dollar. Un message
 * ordinaire coûte autour de 1 000, un budget mensuel quelques millions : des
 * entiers confortables, sans virgule flottante sur le chemin de l'argent.
 *
 * L'utilisateur ne voit jamais ces montants. Il voit un pourcentage, comme
 * avant.
 */

/**
 * Semaines dans un mois moyen : 365,25 / 12 / 7.
 *
 * Diviser par 4 serait plus simple et coûterait 8,7 % : l'année compte 52,18
 * cycles hebdomadaires, pas 48, et accorder `budget / 4` à chacun distribue
 * 13,04 budgets mensuels par an au lieu de 12. Sur un forfait calibré à 30 %
 * de marge, la marge réelle tombe à 24,2 %.
 *
 * Mettre 4 ici est un choix défendable — il est simplement plus généreux
 * qu'il n'en a l'air, et c'est la seule ligne à changer.
 */
export const SEMAINES_PAR_MOIS = 365.25 / 12 / 7;

/**
 * Ce qu'un cycle hebdomadaire accorde, en micro-dollars, à partir du budget
 * mensuel du forfait, lui exprimé en centimes.
 *
 * Deux unités, et c'est délibéré : un appel coûte un millième de centime, donc
 * la consommation se compte en micro-dollars ; un budget de forfait se règle à
 * la main dans la console, donc il se saisit en centimes — comme
 * `priceMonthlyCents` juste à côté. La conversion vit ici, et nulle part
 * ailleurs.
 *
 * Zéro veut dire illimité, comme partout ailleurs dans les forfaits : un
 * budget nul n'est pas un forfait sans budget, c'est un forfait sans plafond.
 */
export function budgetDuCycle(budgetMensuelCents: number): number {
  if (budgetMensuelCents <= 0) return 0;
  return Math.round((budgetMensuelCents * 10_000) / SEMAINES_PAR_MOIS);
}

/** Le coût renvoyé par le fournisseur, en dollars, converti en micro-dollars. */
export function microsDepuisDollars(dollars: number): number {
  if (!Number.isFinite(dollars) || dollars <= 0) return 0;
  return Math.round(dollars * 1_000_000);
}

/**
 * Prix de référence d'un million de jetons facturés, en micro-dollars.
 *
 * Il ne sert qu'au repli ci-dessous. La valeur est celle de Rabbit 1 en
 * entrée, sur laquelle les coefficients sont calibrés.
 */
export const REFERENCE_PAR_MILLION = 300_000;

/**
 * Coût modélisé, quand le fournisseur n'en renvoie aucun.
 *
 * Deux cas : un fournisseur qui ne facture pas au jeton — un GPU loué à
 * l'heure n'a pas de prix par appel —, et un appel dont les compteurs
 * eux-mêmes ont été estimés. Le résultat est marqué comme non mesuré, pour
 * que la console puisse dire quelle part du mois est un chiffre et quelle
 * part est une supposition.
 */
export function coutModelise(jetonsFactures: number): number {
  if (jetonsFactures <= 0) return 0;
  return Math.round((jetonsFactures * REFERENCE_PAR_MILLION) / 1_000_000);
}

/**
 * Le coût à enregistrer pour un appel, et s'il est mesuré ou supposé.
 *
 * Un coût nul renvoyé par le fournisseur est traité comme une absence : c'est
 * ce qu'on reçoit d'une requête servie entièrement par le cache d'un
 * intermédiaire, et le compter à zéro offrirait le quota. Le repli modélisé
 * est plus juste qu'un cadeau.
 */
export function coutDeLAppel(
  coutFournisseurMicros: number | null,
  jetonsFactures: number,
): { micros: number; mesure: boolean } {
  if (coutFournisseurMicros !== null && coutFournisseurMicros > 0) {
    return { micros: coutFournisseurMicros, mesure: true };
  }
  return { micros: coutModelise(jetonsFactures), mesure: false };
}

/** Centimes de dollar → micro-dollars, pour les corrections de la console. */
export function microsDepuisCentimes(centimes: number): number {
  return Math.round(centimes * 10_000);
}

/** Micro-dollars → dollars, arrondis au centime, pour l'affichage admin. */
export function dollarsDepuisMicros(micros: number): number {
  return Math.round(micros / 10_000) / 100;
}
