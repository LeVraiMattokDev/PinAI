import "server-only";

import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";

/**
 * Ce qui tourne réellement, et ce qui devrait tourner.
 *
 * La console savait tout de l'usage et rien de la version en ligne : après une
 * mise en production, la seule façon de vérifier que le bon code servait était
 * d'ouvrir une session SSH. Les trois questions qu'on se pose à ce moment-là —
 * quel commit, construit quand, quelles migrations appliquées — se répondent
 * ici.
 */

export type EtatDeployment = {
  /** Version du `package.json`, celle qu'on annonce. */
  version: string;
  /** Identifiant de build Next.js : change à chaque compilation. */
  buildId: string | null;
  /** Commit déployé, écrit par `scripts/deploy.mjs`. Nul en développement. */
  commit: string | null;
  branche: string | null;
  /** Date de construction, ISO. Nulle si le dépôt n'a jamais été déployé. */
  construitLe: string | null;
  environnement: string;
  migrations: {
    /** Migrations présentes dans le dépôt. */
    attendues: number;
    /** Migrations que la base dit avoir appliquées, sans échec. */
    appliquees: number;
    /**
     * Celles qui manquent en base.
     *
     * Non vide, c'est que `prisma migrate deploy` n'a pas tourné : le code
     * s'attend à des colonnes qui n'existent pas encore, et les erreurs qui
     * suivront n'auront aucun rapport apparent avec un déploiement.
     */
    enAttente: string[];
    /** Une migration interrompue laisse une ligne en échec qui bloque tout. */
    enEchec: string[];
  };
};

/** Écrit par le script de déploiement, juste après un build réussi. */
type Empreinte = {
  commit?: string;
  branche?: string;
  construitLe?: string;
};

async function lireEmpreinte(racine: string): Promise<Empreinte> {
  try {
    const brut = await readFile(join(racine, ".next", "pinai-deploy.json"), "utf8");
    return JSON.parse(brut) as Empreinte;
  } catch {
    // Absente en développement, et après un build lancé à la main : c'est un
    // renseignement en plus, pas une condition de fonctionnement.
    return {};
  }
}

async function lireBuildId(racine: string) {
  try {
    return (await readFile(join(racine, ".next", "BUILD_ID"), "utf8")).trim();
  } catch {
    return null;
  }
}

async function lireVersion(racine: string) {
  try {
    const brut = await readFile(join(racine, "package.json"), "utf8");
    return (JSON.parse(brut) as { version?: string }).version ?? "inconnue";
  } catch {
    return "inconnue";
  }
}

async function migrationsDuDepot(racine: string) {
  try {
    const entrees = await readdir(join(racine, "prisma", "migrations"), {
      withFileTypes: true,
    });
    return entrees
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

export async function etatDuDeploiement(): Promise<EtatDeployment> {
  const racine = process.cwd();

  const [version, buildId, empreinte, attendues, appliquees] = await Promise.all([
    lireVersion(racine),
    lireBuildId(racine),
    lireEmpreinte(racine),
    migrationsDuDepot(racine),
    // `_prisma_migrations` est la table que Prisma tient lui-même. La lire
    // directement évite de lancer la CLI depuis une requête HTTP.
    prisma
      .$queryRaw<
        { migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }[]
      >`
        SELECT migration_name, finished_at, rolled_back_at
          FROM _prisma_migrations
         ORDER BY migration_name`
      .catch(() => []),
  ]);

  const terminees = new Set(
    appliquees
      .filter((m) => m.finished_at !== null && m.rolled_back_at === null)
      .map((m) => m.migration_name)
  );

  return {
    version,
    buildId,
    commit: empreinte.commit ?? null,
    branche: empreinte.branche ?? null,
    construitLe: empreinte.construitLe ?? null,
    environnement: process.env.NODE_ENV ?? "development",
    migrations: {
      attendues: attendues.length,
      appliquees: terminees.size,
      enAttente: attendues.filter((nom) => !terminees.has(nom)),
      enEchec: appliquees
        .filter((m) => m.finished_at === null || m.rolled_back_at !== null)
        .map((m) => m.migration_name),
    },
  };
}

export type VersionPinCode = {
  version: string;
  /** Comptes distincts vus sur cette version. */
  comptes: number;
  taches: number;
  /** Dernier signe de vie, ISO. */
  dernierSigne: string;
};

/**
 * Le parc PinCode, par version.
 *
 * Utile avant de retirer une compatibilité : tant que des postes tournent
 * encore sur une version, la casser se remarque chez quelqu'un.
 */
export async function versionsPinCode(): Promise<VersionPinCode[]> {
  const lignes = await prisma.$queryRaw<
    { version: string | null; comptes: bigint; taches: bigint; dernier: Date }[]
  >`
    SELECT "clientVersion"          AS version,
           count(DISTINCT "userId") AS comptes,
           count(*)                 AS taches,
           max("startedAt")         AS dernier
      FROM pincode_tasks
     WHERE "startedAt" >= now() - interval '30 days'
     GROUP BY "clientVersion"
     ORDER BY max("startedAt") DESC`;

  return lignes.map((l) => ({
    // Les versions antérieures à la télémétrie ne transmettent rien : les
    // regrouper sous un libellé explicite vaut mieux qu'une ligne vide.
    version: l.version ?? "version non transmise",
    comptes: Number(l.comptes),
    taches: Number(l.taches),
    dernierSigne: l.dernier.toISOString(),
  }));
}
