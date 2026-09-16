/**
 * Lecture de l'état des migrations, à partir des lignes de `_prisma_migrations`.
 *
 * Séparé de `version.ts`, qui parle à la base : ici tout est pur, donc testable
 * — et cette logique s'est déjà trompée une fois en production, en signalant
 * une migration en échec sur une base parfaitement saine.
 *
 * Le piège : **une migration peut avoir plusieurs lignes**. Prisma en ajoute
 * une à chaque tentative, et une exécution interrompue laisse sa ligne
 * inachevée en place. Raisonner ligne par ligne fait alors dire deux bêtises à
 * la fois — la migration est comptée deux fois parmi les appliquées, et
 * signalée en échec alors qu'elle a fini par passer.
 *
 * On raisonne donc par nom : appliquée dès qu'une ligne a abouti, en échec
 * seulement si aucune ne l'a fait.
 */

export type LigneMigration = {
  migration_name: string;
  finished_at: Date | null;
  rolled_back_at: Date | null;
};

export type EtatMigrations = {
  attendues: number;
  /** Noms distincts dont au moins une ligne a abouti. */
  appliquees: number;
  /** Présentes dans le dépôt, absentes de la base. */
  enAttente: string[];
  /** Tentées, jamais abouties. Celles-ci bloquent toutes les suivantes. */
  enEchec: string[];
};

export function etatDesMigrations(
  /** Noms des dossiers présents dans `prisma/migrations`. */
  attendues: string[],
  lignes: LigneMigration[],
): EtatMigrations {
  const terminees = new Set(
    lignes
      .filter((l) => l.finished_at !== null && l.rolled_back_at === null)
      .map((l) => l.migration_name),
  );

  const enEchec = [
    ...new Set(
      lignes
        .filter((l) => l.finished_at === null || l.rolled_back_at !== null)
        .map((l) => l.migration_name)
        .filter((nom) => !terminees.has(nom)),
    ),
  ];

  return {
    attendues: attendues.length,
    appliquees: terminees.size,
    enAttente: attendues.filter((nom) => !terminees.has(nom)),
    enEchec,
  };
}
