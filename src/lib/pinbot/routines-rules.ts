import { Cron } from "croner";

/**
 * Le calcul des routines : quand la prochaine exécution tombe.
 *
 * Expressions cron à cinq champs et fuseau IANA, comme Rakazo ; « @once »
 * désigne une exécution unique, déjà fixée dans `prochaineExecution`. Le
 * fuseau par défaut est celui de nos utilisateurs : « 8 h » veut dire 8 h en
 * Valais, été comme hiver.
 */
export const FUSEAU_PAR_DEFAUT = "Europe/Zurich";
export const UNE_FOIS = "@once";

/** Plus court intervalle accepté : en dessous, une routine coûte sans servir. */
export const INTERVALLE_MIN_MINUTES = 15;

export function fuseauValide(fuseau: string): boolean {
  try {
    new Intl.DateTimeFormat("fr-CH", { timeZone: fuseau });
    return true;
  } catch {
    return false;
  }
}

export function cronValide(expression: string, fuseau = FUSEAU_PAR_DEFAUT): boolean {
  if (expression.trim().split(/\s+/).length !== 5) return false;
  try {
    new Cron(expression, { timezone: fuseau, paused: true });
    return true;
  } catch {
    return false;
  }
}

/** La prochaine date, après `apres`, parmi toutes les expressions. */
export function prochaineExecution(
  crons: string[],
  fuseau: string,
  apres: Date
): Date | null {
  let meilleure: Date | null = null;
  for (const expression of crons) {
    if (expression === UNE_FOIS || !cronValide(expression, fuseau)) continue;
    const suivante = new Cron(expression, { timezone: fuseau, paused: true }).nextRun(apres);
    if (suivante && (!meilleure || suivante < meilleure)) meilleure = suivante;
  }
  return meilleure;
}

/**
 * Deux exécutions trop rapprochées ? On regarde les trois prochaines : un
 * « toutes les minutes » déguisé en liste d'heures se voit aussi.
 */
export function tropFrequent(crons: string[], fuseau: string, apres: Date): boolean {
  let date = apres;
  let precedente: Date | null = null;
  for (let i = 0; i < 4; i++) {
    const suivante = prochaineExecution(crons, fuseau, date);
    if (!suivante) return false;
    if (precedente && suivante.getTime() - precedente.getTime() < INTERVALLE_MIN_MINUTES * 60_000) {
      return true;
    }
    precedente = suivante;
    date = suivante;
  }
  return false;
}

export type Planification =
  | { cron: string }
  | { dansMinutes: number }
  | { le: string };

/**
 * Traduit ce que le modèle demande en ce qu'on enregistre. Une erreur est
 * renvoyée en clair au modèle, qui corrige sa demande au tour suivant.
 */
export function planifier(
  demande: Planification,
  fuseau: string,
  maintenant: Date
): { crons: string[]; prochaine: Date } | { erreur: string } {
  if (!fuseauValide(fuseau)) return { erreur: `Fuseau horaire inconnu : ${fuseau}.` };

  if ("cron" in demande) {
    const cron = demande.cron.trim();
    if (!cronValide(cron, fuseau)) {
      return { erreur: "Expression cron invalide : il faut cinq champs (minute heure jour mois jour-de-semaine)." };
    }
    if (tropFrequent([cron], fuseau, maintenant)) {
      return { erreur: `Une routine ne peut pas tourner plus d'une fois toutes les ${INTERVALLE_MIN_MINUTES} minutes.` };
    }
    const prochaine = prochaineExecution([cron], fuseau, maintenant);
    return prochaine ? { crons: [cron], prochaine } : { erreur: "Cette expression ne se déclenche jamais." };
  }

  if ("dansMinutes" in demande) {
    const minutes = Math.round(demande.dansMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60 * 24 * 366) {
      return { erreur: "Le délai doit être compris entre 1 minute et un an." };
    }
    return { crons: [UNE_FOIS], prochaine: new Date(maintenant.getTime() + minutes * 60_000) };
  }

  const date = new Date(demande.le);
  if (Number.isNaN(date.getTime())) return { erreur: "Date illisible : utilisez le format ISO 8601." };
  if (date.getTime() <= maintenant.getTime()) return { erreur: "Cette date est déjà passée." };
  return { crons: [UNE_FOIS], prochaine: date };
}
