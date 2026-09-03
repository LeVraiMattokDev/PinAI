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

/**
 * Durée du droit au tarif étudiant, en mois.
 *
 * Un droit sans échéance ne s'éteint jamais : dans trois ans, des comptes
 * accordés aujourd'hui paieraient encore le tarif étudiant longtemps après la
 * fin des études. Douze mois, c'est une année scolaire — la remise se
 * reconduit sur une nouvelle attestation, pas sur l'oubli.
 */
export const REMISE_VALIDITE_MOIS = 12;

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

/**
 * La remise étudiante s'applique-t-elle à cette souscription ?
 *
 * Trois conditions, et la même fonction des deux côtés — la page qui barre le
 * prix et la route qui pose le coupon : le forfait doit être de ceux qui la
 * portent, et la périodicité doit être mensuelle.
 *
 * Le tarif annuel est déjà une remise. Les cumuler ferait tomber le prix bien
 * en dessous de la moitié du plein tarif, et personne ne s'en offusque
 * ailleurs : c'est l'un ou l'autre, au choix de la personne.
 */
export function remiseEtudianteApplicable(souscription: {
  /** La personne a demandé le tarif étudiant, et son droit est ouvert. */
  etudiant: boolean;
  /** Le forfait porte l'offre étudiante. */
  eligible: boolean;
  /** La souscription est à l'année. */
  annuel: boolean;
}): boolean {
  const { etudiant, eligible, annuel } = souscription;
  return etudiant && eligible && !annuel;
}

/**
 * La date à laquelle un droit accordé maintenant s'éteint.
 *
 * Le même jour du mois, douze mois plus tard. Un 29 février tombe au 1er mars
 * l'année suivante : la remise dure un jour de moins, ce qui ne se plaide pas.
 */
export function finValidite(depuis: Date): Date {
  const fin = new Date(depuis.getTime());
  fin.setMonth(fin.getMonth() + REMISE_VALIDITE_MOIS);
  return fin;
}

/**
 * Le droit est-il encore ouvert à cet instant ?
 *
 * Une échéance absente vaut droit ouvert : c'est le cas des décisions prises
 * avant qu'on borne l'offre, et retirer la remise à quelqu'un sans le lui dire
 * serait la pire façon de la borner. La reprise de données leur a posé une
 * échéance ; ce repli ne sert qu'à ne jamais révoquer par accident.
 */
export function droitOuvert(fin: Date | null, maintenant = new Date()): boolean {
  return fin === null || fin.getTime() > maintenant.getTime();
}
