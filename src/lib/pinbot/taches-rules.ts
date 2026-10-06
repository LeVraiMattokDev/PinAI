/**
 * Les états d'une tâche de PinBot et ce qui fait passer de l'un à l'autre.
 *
 * Repris du cycle de vie des exécutions de Rakazo (Apache-2.0), simplifié :
 * un seul bot par compte, un seul worker à la fois sur une tâche, tenu par un
 * bail renouvelé chaque minute. Un worker qui meurt laisse expirer son bail ;
 * un autre reprend la tâche depuis son dernier état enregistré.
 */
export const STATUTS = [
  "en_file",
  "en_cours",
  "attend_accord",
  "attend_reponse",
  "attend_reprise",
  "terminee",
  "echouee",
  "annulee",
] as const;

export type StatutTache = (typeof STATUTS)[number];

export const TERMINAUX: readonly StatutTache[] = ["terminee", "echouee", "annulee"];

/** Les tâches qui occupent le bot : une nouvelle demande s'y rattache. */
export const ACTIFS: readonly StatutTache[] = [
  "en_file",
  "en_cours",
  "attend_accord",
  "attend_reponse",
  "attend_reprise",
];

const TRANSITIONS: Record<StatutTache, readonly StatutTache[]> = {
  en_file: ["en_cours", "annulee"],
  en_cours: ["en_file", "attend_accord", "attend_reponse", "attend_reprise", "terminee", "echouee", "annulee"],
  attend_accord: ["en_file", "annulee"],
  attend_reponse: ["en_file", "annulee"],
  attend_reprise: ["en_file", "annulee"],
  terminee: [],
  echouee: [],
  annulee: [],
};

export function estStatut(valeur: string): valeur is StatutTache {
  return (STATUTS as readonly string[]).includes(valeur);
}

export function peutPasser(de: string, vers: StatutTache): boolean {
  return estStatut(de) && TRANSITIONS[de].includes(vers);
}

export function estTerminal(statut: string): boolean {
  return (TERMINAUX as readonly string[]).includes(statut);
}

export function estActif(statut: string): boolean {
  return (ACTIFS as readonly string[]).includes(statut);
}

/** Durée d'un bail : assez pour un appel au modèle lent, renouvelé à mi-course. */
export const BAIL_MS = 5 * 60_000;
export const RENOUVELLEMENT_MS = 60_000;

/** Nombre maximal d'allers-retours avec le modèle dans une tâche. */
export const TOURS_MAX = 40;

/**
 * Le statut à afficher pour une tâche, en français. Les attentes sont
 * formulées du point de vue de l'utilisateur : c'est lui qui débloque.
 */
export function libelleStatut(statut: string): string {
  switch (statut) {
    case "en_file":
      return "En attente";
    case "en_cours":
      return "Au travail";
    case "attend_accord":
      return "Attend votre accord";
    case "attend_reponse":
      return "Attend votre réponse";
    case "attend_reprise":
      return "Attend que vous preniez la main";
    case "terminee":
      return "Terminé";
    case "echouee":
      return "Échec";
    case "annulee":
      return "Arrêté";
    default:
      return statut;
  }
}
