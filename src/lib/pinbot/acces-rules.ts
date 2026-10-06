import { SEMAINES_PAR_MOIS } from "@/lib/budget-rules";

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
 * Minutes d'ordinateur d'un cycle.
 *
 * Le forfait parle en heures par mois parce que c'est ce qu'on lit sur une
 * page de tarifs ; l'app découpe tout en cycles hebdomadaires, comme le
 * budget (`budgetDuCycle`), et divise donc par le même nombre de semaines
 * par mois — pas par 4, qui donnerait treize cycles pleins par an.
 */
export function minutesDuCycle(heuresMois: number): number {
  if (!Number.isFinite(heuresMois) || heuresMois <= 0) return 0;
  return Math.floor((heuresMois * 60) / SEMAINES_PAR_MOIS);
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
