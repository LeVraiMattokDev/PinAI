/**
 * Refait la capture d'écran affichée sur la page d'accueil.
 *
 *   npm run build && npm run apercu
 *
 * La capture est prise sur le serveur de production, jamais sur `next dev` :
 * le mode développement superpose son badge en bas à gauche, pile sur
 * l'avatar du compte. Le rendu vient de /apercu, c'est-à-dire du vrai écran de
 * conversation rempli d'un échange fictif — si l'interface change, la capture
 * suit, à condition de relancer cette commande.
 *
 * Chrome est cherché aux emplacements habituels de Windows et de Linux ;
 * CHROME_PATH a le dernier mot.
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SORTIE = join(RACINE, "public", "apercu-chat.png");
const PORT = Number(process.env.PORT_APERCU ?? 3123);
const URL_PAGE = `http://127.0.0.1:${PORT}/apercu`;

/** Deux fois la taille d'affichage : la capture reste nette sur écran Retina. */
const LARGEUR = 1400;
const HAUTEUR = 880;

const CANDIDATS = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

const chrome = CANDIDATS.find((p) => existsSync(p));
if (!chrome) {
  console.error(
    "Chrome introuvable. Indiquez le chemin dans CHROME_PATH puis relancez."
  );
  process.exit(1);
}

if (!existsSync(join(RACINE, ".next", "BUILD_ID"))) {
  console.error("Aucun build trouvé. Lancez `npm run build` d'abord.");
  process.exit(1);
}

/** Attend que le serveur réponde, plutôt que de dormir au hasard. */
async function attendre(url, essais = 60) {
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // le serveur n'écoute pas encore
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} n'a pas répondu.`);
}

const serveur = spawn(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["next", "start", "-p", String(PORT)],
  { cwd: RACINE, stdio: "ignore", shell: process.platform === "win32" }
);

try {
  await attendre(URL_PAGE);

  mkdirSync(join(RACINE, "public"), { recursive: true });
  rmSync(SORTIE, { force: true });

  const profil = join(RACINE, ".next", "cache", "chrome-apercu");
  await new Promise((resolve, reject) => {
    const p = spawn(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--hide-scrollbars",
        "--virtual-time-budget=10000",
        "--force-device-scale-factor=2",
        `--window-size=${LARGEUR},${HAUTEUR}`,
        `--user-data-dir=${profil}`,
        `--screenshot=${SORTIE}`,
        URL_PAGE,
      ],
      { stdio: "ignore" }
    );
    p.on("error", reject);
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`Chrome a rendu ${code}`))
    );
  });

  if (!existsSync(SORTIE)) throw new Error("Chrome n'a produit aucun fichier.");
  console.log(`Capture écrite dans public/apercu-chat.png (${LARGEUR * 2}×${HAUTEUR * 2})`);
} finally {
  serveur.kill();
}
