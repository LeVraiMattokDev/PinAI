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
import { existsSync, rmSync } from "node:fs";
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

function etape(titre, commande, args, { capturer = false } = {}) {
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
    process.exit(1);
  }
}

etape("Dépendances", npm, ["ci"]);
// La sortie des migrations est capturée pour pouvoir expliquer un échec.
etape("Migrations", npm, ["run", "db:deploy"], { capturer: true });

process.stdout.write(`\n${GRAS}── Nettoyage du build précédent${FIN}\n`);
rmSync(join(RACINE, ".next"), { recursive: true, force: true });

etape("Build", npm, ["run", "build"]);

if (!existsSync(join(RACINE, ".next", "BUILD_ID"))) {
  process.stderr.write(
    `\n${ROUGE}Le build n'a rien produit. Rien n'a été rechargé.${FIN}\n`
  );
  process.exit(1);
}

// PM2 n'est pas toujours là : en développement, le build seul suffit.
const connu = spawnSync(pm2, ["describe", "pinai"], {
  cwd: RACINE,
  stdio: "ignore",
  shell: process.platform === "win32",
});

if (connu.status === 0) {
  etape("Rechargement du service", pm2, ["restart", "pinai", "--update-env"]);
  process.stdout.write("\n   En ligne. `pm2 logs pinai` pour la suite.\n\n");
} else {
  process.stdout.write(
    "\n   Build prêt. PM2 ne gère pas « pinai » ici, rien n'a été rechargé.\n\n"
  );
}
