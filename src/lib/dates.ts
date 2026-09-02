/**
 * Fuseau horaire des dates affichées.
 *
 * Sans consigne, `Intl` suit celui de la machine : un serveur réglé en UTC
 * affichait 05:57 pour un message envoyé à 07:57, deux heures plus tôt que la
 * réalité. Les dates de PinAI sont celles de l'association, pas celles du
 * datacenter — même le jour où le serveur déménage.
 */
export const FUSEAU = "Europe/Zurich";

/**
 * Ajoute n mois à une date, en restant dans le mois d'arrivée.
 *
 * Le 31 janvier plus un mois donne le 28 février, pas le 3 mars. On repart
 * toujours de l'ancre plutôt que de la période précédente : sans cela, un
 * cycle ancré au 31 tomberait au 28 en février et y resterait.
 */
function ajouterMois(ancre: Date, n: number): Date {
  const jour = ancre.getDate();
  const d = new Date(ancre.getFullYear(), ancre.getMonth() + n, 1, 0, 0, 0, 0);
  const dernier = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(jour, dernier));
  return d;
}

/**
 * Début de la période en cours pour un compte.
 *
 * Le compteur ne se remet pas à zéro le 1er du mois mais à la date
 * anniversaire : celle de l'abonnement s'il y en a un, sinon celle de la
 * création du compte. Quelqu'un qui s'inscrit le 28 dispose ainsi d'un mois
 * entier, au lieu de perdre son quota trois jours plus tard.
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

  const mois =
    (maintenant.getFullYear() - ancre.getFullYear()) * 12 +
    (maintenant.getMonth() - ancre.getMonth());
  const candidat = ajouterMois(jourZero, mois);
  // Le jour du mois n'est pas encore atteint : la période courante a commencé
  // le mois d'avant.
  return candidat > maintenant ? ajouterMois(jourZero, mois - 1) : candidat;
}

/** Date de remise à zéro : un mois après le début de la période en cours. */
export function finDuCycle(ancre: Date, maintenant = new Date()): Date {
  const debut = debutDuCycle(ancre, maintenant);
  const mois =
    (debut.getFullYear() - ancre.getFullYear()) * 12 +
    (debut.getMonth() - ancre.getMonth());
  return ajouterMois(
    new Date(
      ancre.getFullYear(),
      ancre.getMonth(),
      ancre.getDate(),
      0,
      0,
      0,
      0,
    ),
    mois + 1,
  );
}
