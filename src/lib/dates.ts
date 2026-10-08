/**
 * Fuseau horaire des dates affichées.
 *
 * Sans consigne, `Intl` suit celui de la machine : un serveur réglé en UTC
 * affichait 05:57 pour un message envoyé à 07:57, deux heures plus tôt que la
 * réalité. Les dates de PinAI sont celles de l'association, pas celles du
 * datacenter — même le jour où le serveur déménage.
 */
export const FUSEAU = "Europe/Zurich";

const JOUR_LONG = {
  fr: new Intl.DateTimeFormat("fr-CH", { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" }),
  en: new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" }),
};

const HORODATAGE = {
  fr: new Intl.DateTimeFormat("fr-CH", { timeZone: FUSEAU, dateStyle: "long", timeStyle: "short" }),
  en: new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, dateStyle: "long", timeStyle: "short" }),
};

/** « 3 septembre 2027 à 14:05 », l'heure de Suisse, pour dire quand c'est arrivé. */
export function horodatage(date: Date, langue: "fr" | "en" = "fr"): string {
  return HORODATAGE[langue].format(date);
}

/**
 * « 3 septembre 2027 », pour une échéance qu'on annonce.
 *
 * En clair et non en chiffres : une date de fin de droit se lit dans un
 * e-mail et sur une page, elle ne se déchiffre pas.
 */
export function dateLongue(date: Date, langue: "fr" | "en" = "fr"): string {
  return JOUR_LONG[langue].format(date);
}

/**
 * Début de la période de consommation d'un compte.
 *
 * Le compteur repart chaque semaine, à la date anniversaire du compte : celle
 * de l'abonnement s'il y en a un, sinon celle de la création. Quelqu'un qui
 * s'inscrit un jeudi voit donc son quota repartir tous les jeudis, et pas le
 * lundi comme tout le monde.
 *
 * Le calcul se fait en jours civils et non en millisecondes : entre deux
 * changements d'heure, une semaine dure 167 ou 169 heures, et un compte à
 * cheval sur ce basculement se retrouverait décalé d'un jour.
 */
export function debutDuCycle(ancre: Date, maintenant = new Date()): Date {
  const jourZero = new Date(
    ancre.getFullYear(),
    ancre.getMonth(),
    ancre.getDate(),
    0,
    0,
    0,
    0,
  );
  if (jourZero >= maintenant) return jourZero;

  // Approche directe, puis correction : le saut est bon à un cycle près, et
  // les deux boucles ne tournent qu'au voisinage d'un changement d'heure.
  const jours = Math.floor(
    (maintenant.getTime() - jourZero.getTime()) / 86_400_000,
  );
  const debut = new Date(jourZero);
  debut.setDate(debut.getDate() + Math.floor(jours / 7) * 7);

  while (debut > maintenant) debut.setDate(debut.getDate() - 7);
  for (;;) {
    const suivant = new Date(debut);
    suivant.setDate(suivant.getDate() + 7);
    if (suivant > maintenant) break;
    debut.setTime(suivant.getTime());
  }
  return debut;
}

/** Date de remise à zéro : une semaine après le début de la période en cours. */
export function finDuCycle(ancre: Date, maintenant = new Date()): Date {
  const fin = debutDuCycle(ancre, maintenant);
  fin.setDate(fin.getDate() + 7);
  return fin;
}
