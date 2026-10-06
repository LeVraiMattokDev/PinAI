/**
 * Mise en ligne d'une nouvelle version, dans le bon ordre.
 *
 *   npm run deploy
 *
 * L'ordre n'est pas décoratif. Chaque étape suppose la précédente, et sauter
 * la première casse la dernière : un `npm run build` lancé sans avoir installé
 * une dépendance nouvellement ajoutée échoue à mi-chemin, laisse un .next
 * incomplet, et le serveur se met alors à rendre des pages dont un morceau de
 * JavaScript manque — la page ne s'affiche pas, sans message qui désigne la
 * cause.
 *
 * D'où le nettoyage systématique de .next : un build interrompu laisse des
 * fichiers que le suivant ne remplace pas forcément.
 *
 * Rien n'est rechargé si une étape échoue : mieux vaut garder la version qui
 * tourne qu'en installer une à moitié.
 */

import { spawnSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const pm2 = process.platform === "win32" ? "pm2.cmd" : "pm2";

const GRAS = "[1m";
const ROUGE = "[31m";
const AMBRE = "[33m";
const FIN = "[0m";

/**
 * Une migration qui s'arrête en chemin bloque toutes les suivantes, et Prisma
 * renvoie vers une page de documentation plutôt que vers la commande à taper.
 * On la donne ici, le nom déjà rempli.
 *
 * Le cas courant : la base porte déjà le changement, parce qu'une exécution
 * précédente s'est interrompue entre l'écriture en base et son enregistrement.
 * Il n'y a alors rien à rejouer, seulement à le constater.
 */
function expliquerMigration(sortie) {
  if (!sortie.includes("P3018")) return;
  const nom = sortie.match(/Migration name: (\S+)/)?.[1];
  if (!nom) return;

  const dejaFait = /already exists|does not exist/.test(sortie);
  process.stderr.write(
    `\n${AMBRE}   Une migration s'est arrêtée en chemin.${FIN}\n` +
      (dejaFait
        ? `${AMBRE}   La base porte déjà ce changement : il suffit de le constater.${FIN}\n`
        : `${AMBRE}   Corrigez la base à la main, puis constatez la migration.${FIN}\n`) +
      `\n     npx prisma migrate resolve --applied ${nom}\n     npm run deploy\n`
  );
}

function etape(titre, commande, args, { capturer = false, note = null } = {}) {
  process.stdout.write(`\n${GRAS}── ${titre}${FIN}\n`);
  const r = spawnSync(commande, args, {
    cwd: RACINE,
    stdio: capturer ? ["inherit", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    shell: process.platform === "win32",
  });

  if (capturer) {
    process.stdout.write(r.stdout ?? "");
    process.stderr.write(r.stderr ?? "");
  }

  if (r.status !== 0) {
    if (capturer) expliquerMigration(`${r.stdout ?? ""}${r.stderr ?? ""}`);
    process.stderr.write(
      `\n${ROUGE}Échec : ${titre}. Rien n'a été rechargé.${FIN}\n`
    );
    if (note) process.stderr.write(`${AMBRE}${note}${FIN}\n`);
    process.exit(1);
  }
}

etape("Dépendances", npm, ["ci"]);

// Les migrations passent avant le build, et il a fallu s'y résoudre.
//
// L'ordre inverse semblait plus prudent : une compilation qui échoue ne
// laissait pas derrière elle une base déjà migrée. Sauf que **le build lit la
// base** — il prérend /assistants, qui interroge les assistants et les
// forfaits. Toute migration ajoutant une colonne que le nouveau code lit
// faisait donc échouer le build contre l'ancien schéma, et le déploiement ne
// pouvait plus aboutir sans migrer à la main d'abord.
//
// La sécurité vient maintenant d'une règle sur les migrations elles-mêmes, et
// non de leur position : une migration doit rester lisible par le code qui
// tourne encore. On ajoute dans un déploiement, on retire dans le suivant —
// une colonne nouvelle est ignorée par l'ancien code, une colonne supprimée le
// casse. Un build qui échoue laisse alors une base que la version en ligne
// continue de servir.
//
// Une suppression de colonne ne se met donc jamais dans le même déploiement
// que le code qui cesse de l'utiliser.
etape("Migrations", npm, ["run", "db:deploy"], { capturer: true });

process.stdout.write(`\n${GRAS}── Nettoyage du build précédent${FIN}\n`);
// Reste une coupure : PM2 sert encore depuis `.next` pendant qu'on le vide,
// et les visiteurs en cours perdent leurs fragments le temps du build. Pour
// la supprimer il faudrait compiler dans un autre `distDir` et le permuter
// juste avant le redémarrage ; ce n'est pas fait ici.
rmSync(join(RACINE, ".next"), { recursive: true, force: true });

etape("Build", npm, ["run", "build"], {
  note:
    "   Les migrations, elles, sont passées : la base est en avance sur la\n" +
    "   version qui tourne. C'est sans conséquence tant que la migration se\n" +
    "   contente d'ajouter — corrigez le build et relancez `npm run deploy`.",
});

if (!existsSync(join(RACINE, ".next", "BUILD_ID"))) {
  process.stderr.write(
    `\n${ROUGE}Le build n'a rien produit. Rien n'a été rechargé.${FIN}\n`
  );
  process.exit(1);
}

// Laisse dans le build de quoi répondre, depuis la console, à « qu'est-ce qui
// tourne au juste ? ». Sans cette trace, la seule réponse passe par SSH.
const git = (...args) => {
  const r = spawnSync("git", args, { cwd: RACINE, encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
};
writeFileSync(
  join(RACINE, ".next", "pinai-deploy.json"),
  JSON.stringify(
    {
      commit: git("rev-parse", "HEAD"),
      branche: git("rev-parse", "--abbrev-ref", "HEAD"),
      construitLe: new Date().toISOString(),
    },
    null,
    2
  )
);

// PM2 n'est pas toujours là : en développement, le build seul suffit.
const connu = spawnSync(pm2, ["describe", "pinai"], {
  cwd: RACINE,
  stdio: "ignore",
  shell: process.platform === "win32",
});

if (connu.status === 0) {
  // `startOrReload` sur le fichier plutôt que `restart pinai` : le worker de
  // PinBot démarre au premier déploiement qui le contient, et les deux
  // processus repartent ensuite ensemble, sur le même code.
  etape("Rechargement des services", pm2, ["startOrReload", "ecosystem.config.cjs", "--update-env"]);
  process.stdout.write("\n   En ligne. `pm2 logs pinai` et `pm2 logs pinai-pinbot` pour la suite.\n\n");
} else {
  process.stdout.write(
    "\n   Build prêt. PM2 ne gère pas « pinai » ici, rien n'a été rechargé.\n\n"
  );
}
