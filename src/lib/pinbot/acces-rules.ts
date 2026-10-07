/**
 * Qui a droit à PinBot, et à combien d'ordinateur.
 *
 * Le forfait qui compte est celui que résout `resolveUserEntitlement` : le
 * forfait personnel ou le meilleur siège d'équipe. PinBot et son ordinateur
 * sont deux droits distincts : un forfait peut offrir le bot (recherche,
 * routines, mémoire) sans heure d'ordinateur.
 */
export type DroitsPinBot = {
  pinbotInclus: boolean;
  pinbotHeuresMois: number;
} | null;

export function aAccesPinBot(plan: DroitsPinBot): boolean {
  return Boolean(plan?.pinbotInclus);
}

export function aUnOrdinateur(plan: DroitsPinBot): boolean {
  return aAccesPinBot(plan) && (plan?.pinbotHeuresMois ?? 0) > 0;
}

/**
 * Minutes d'ordinateur d'un mois.
 *
 * Les heures se comptent au mois, comme le forfait les vend, et non à la
 * semaine comme le budget. Découpées en semaines, 3 h par mois devenaient
 * 41 minutes : un abonné lisait « 0 h 41 restantes » sur un forfait annoncé
 * à 3 h, et une seule tâche longue ne tenait plus dans la semaine. Le
 * budget a besoin du découpage pour lisser une dépense ; l'ordinateur, qui
 * est un temps, se consomme d'une traite.
 */
export function minutesDuMois(heuresMois: number): number {
  if (!Number.isFinite(heuresMois) || heuresMois <= 0) return 0;
  return Math.floor(heuresMois * 60);
}

/**
 * Début du mois d'ordinateur en cours : minuit, le jour anniversaire de
 * l'abonnement ou du compte, comme le cycle hebdomadaire (`debutDuCycle`).
 * Un compte né un 31 repart le dernier jour des mois plus courts.
 */
export function debutDuMois(ancre: Date, maintenant: Date): Date {
  const jour = ancre.getDate();
  const aLaDate = (annee: number, mois: number) => {
    const dernier = new Date(annee, mois + 1, 0).getDate();
    return new Date(annee, mois, Math.min(jour, dernier), 0, 0, 0, 0);
  };
  let debut = aLaDate(maintenant.getFullYear(), maintenant.getMonth());
  if (debut > maintenant) debut = aLaDate(maintenant.getFullYear(), maintenant.getMonth() - 1);
  const jourZero = new Date(ancre.getFullYear(), ancre.getMonth(), jour, 0, 0, 0, 0);
  return debut < jourZero ? jourZero : debut;
}

/**
 * Un ordinateur de plus peut-il s'allumer ?
 *
 * Tous les forfaits en ont un, gratuit compris, mais la machine n'en fait
 * tourner que quelques-uns à la fois : sans place gardée, deux comptes
 * gratuits suffiraient à répondre « tout est occupé » à un abonné. Avec une
 * seule place en tout, rien n'est réservé, sinon le gratuit n'en aurait aucune.
 */
export function peutAllumer(allumes: number, maximum: number, payant: boolean): boolean {
  const reservees = payant || maximum < 2 ? 0 : 1;
  return allumes < maximum - reservees;
}

/** Minutes consommées entre deux dates, sessions encore ouvertes comprises. */
export function minutesUtilisees(
  sessions: { debut: Date; fin: Date | null }[],
  depuis: Date,
  maintenant: Date
): number {
  let total = 0;
  for (const s of sessions) {
    const debut = Math.max(s.debut.getTime(), depuis.getTime());
    const fin = (s.fin ?? maintenant).getTime();
    if (fin > debut) total += fin - debut;
  }
  return Math.ceil(total / 60_000);
}

/**
 * Délai avant d'effacer les données d'un compte qui a perdu PinBot par une
 * autre voie que la fin de son abonnement (siège d'équipe retiré, forfait
 * modifié dans la console). Sans lui, une case décochée par erreur dans la
 * console effacerait les bots de tous les abonnés au balayage suivant.
 */
export const DELAI_GRACE_MS = 24 * 60 * 60_000;

export type DecisionDroits =
  | { action: "rien" }
  | { action: "marquer" }
  | { action: "lever" }
  | { action: "supprimer"; quoi: "tout" | "ordinateur" };

/**
 * Que faire des données PinBot d'un compte, au vu de ses droits ?
 *
 * `immediat` : la perte vient de la fin effective de l'abonnement, que
 * Mathys veut voir suivie d'une suppression immédiate. Un échec de paiement
 * n'y mène pas : Stripe garde le statut `past_due`, qui donne encore droit.
 */
export function decisionDroits(
  droits: DroitsPinBot,
  sansDroitDepuis: Date | null,
  maintenant: Date,
  immediat: boolean
): DecisionDroits {
  const bot = aAccesPinBot(droits);
  const ordinateur = aUnOrdinateur(droits);
  if (bot && ordinateur) return sansDroitDepuis ? { action: "lever" } : { action: "rien" };
  const quoi = bot ? "ordinateur" : "tout";
  if (immediat) return { action: "supprimer", quoi };
  if (!sansDroitDepuis) return { action: "marquer" };
  return maintenant.getTime() - sansDroitDepuis.getTime() >= DELAI_GRACE_MS
    ? { action: "supprimer", quoi }
    : { action: "rien" };
}
