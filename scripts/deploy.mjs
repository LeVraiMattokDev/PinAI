/**
 * Mise en ligne d'une nouvelle version, dans le bon ordre.
 *
 *   npm run deploy
 *
 * L'ordre n'est pas décoratif. Chaque étape suppose la précédente, et sauter
 * la première casse la dernière : un `npm run build` lancé sans avoir installé
 * une dépendance nouvellement ajoutée échoue à mi-chemin, laisse un .next
 * incomplet, et le serveur se met alors à rendre des pages dont un morceau de
 * JavaScript manque — la page se charge à moitié, sans message d'erreur utile.
 *
 * D'où le nettoyage systématique de .next : un build interrompu laisse des
 * fichiers que le suivant ne remplace pas forcément.
 */

import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function etape(titre, commande, args) {
  process.stdout.write(`\n\u001b[1m── ${titre}\u001b[0m\n`);
  const r = spawnSync(commande, args, {
    cwd: RACINE,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (r.status !== 0) {
    process.stderr.write(`\n\u001b[31mÉchec : ${titre}. Rien n'a été rechargé.\u001b[0m\n`);
    process.exit(1);
  }
}

etape("Dépendances", npm, ["ci"]);
etape("Migrations", npm, ["run", "db:deploy"]);

process.stdout.write("\n\u001b[1m── Nettoyage du build précédent\u001b[0m\n");
rmSync(join(RACINE, ".next"), { recursive: true, force: true });

etape("Build", npm, ["run", "build"]);

if (!existsSync(join(RACINE, ".next", "BUILD_ID"))) {
  process.stderr.write("\n\u001b[31mLe build n'a rien produit. Rien n'a été rechargé.\u001b[0m\n");
  process.exit(1);
}

// PM2 n'est pas toujours là : en développement, le build seul suffit.
const pm2 = spawnSync(process.platform === "win32" ? "pm2.cmd" : "pm2", ["describe", "pinai"], {
  cwd: RACINE,
  stdio: "ignore",
  shell: process.platform === "win32",
});
if (pm2.status === 0) {
  etape("Rechargement du service", process.platform === "win32" ? "pm2.cmd" : "pm2", [
    "restart",
    "pinai",
    "--update-env",
  ]);
  process.stdout.write("\n   En ligne. `pm2 logs pinai` pour la suite.\n\n");
} else {
  process.stdout.write("\n   Build prêt. PM2 ne gère pas « pinai » ici, rien n'a été rechargé.\n\n");
}
