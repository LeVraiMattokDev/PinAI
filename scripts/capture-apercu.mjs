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

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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
  const portCdp = Number(process.env.PORT_CDP ?? 9455);

  // Chrome ne sait plus prendre de capture en ligne de commande : depuis la
  // version 151, `--screenshot` est ignore par le headless moderne et sort
  // avec le code 0 sans rien ecrire. On pilote donc le navigateur par son
  // protocole de debogage, qui rend l'image dans la reponse.
  const nav = spawn(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--hide-scrollbars",
      `--remote-debugging-port=${portCdp}`,
      `--user-data-dir=${profil}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    await attendre(`http://127.0.0.1:${portCdp}/json/version`);

    const onglet = await (
      await fetch(
        `http://127.0.0.1:${portCdp}/json/new?` +
          encodeURIComponent("about:blank"),
        { method: "PUT" }
      )
    ).json();

    const ws = new WebSocket(onglet.webSocketDebuggerUrl);
    let compteur = 0;
    const attentes = new Map();
    ws.addEventListener("message", (e) => {
      const m = JSON.parse(e.data);
      if (m.id && attentes.has(m.id)) {
        attentes.get(m.id)(m);
        attentes.delete(m.id);
      }
    });
    await new Promise((r) => ws.addEventListener("open", r));
    const envoyer = (methode, params = {}) =>
      new Promise((r) => {
        const id = ++compteur;
        attentes.set(id, r);
        ws.send(JSON.stringify({ id, method: methode, params }));
      });

    // Deux fois la taille d'affichage : la capture reste nette sur Retina.
    await envoyer("Emulation.setDeviceMetricsOverride", {
      width: LARGEUR,
      height: HAUTEUR,
      deviceScaleFactor: 2,
      mobile: false,
    });
    // Un refus de mesure déjà enregistré : sans lui, le bandeau des cookies
    // s'affiche par-dessus le champ de saisie, au milieu de la capture.
    await envoyer("Network.setCookie", {
      name: "pinai-mesure",
      value: "refuse",
      url: URL_PAGE,
    });
    await envoyer("Page.navigate", { url: URL_PAGE });
    await new Promise((r) => setTimeout(r, 9000));

    const ou = await envoyer("Runtime.evaluate", {
      expression: "location.pathname",
      returnByValue: true,
    });
    if (ou.result?.result?.value !== "/apercu") {
      throw new Error(`La page ouverte n'est pas /apercu mais ${ou.result?.result?.value}.`);
    }

    const img = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(SORTIE, Buffer.from(img.result.data, "base64"));
    ws.close();
  } finally {
    nav.kill();
  }

  if (!existsSync(SORTIE)) throw new Error("Chrome n'a produit aucun fichier.");
  console.log(`Capture écrite dans public/apercu-chat.png (${LARGEUR * 2}×${HAUTEUR * 2})`);
} finally {
  arreter(serveur);
}

/**
 * Arrete le serveur, y compris ses enfants.
 *
 * Sur Windows, `next start` est lance a travers un shell : `kill()` ne tue que
 * ce shell, et le serveur survit. Il repond alors aux executions suivantes
 * avec l'ancien build, sans que rien ne le signale, et la capture parait
 * refaite alors qu'elle montre la version d'avant.
 */
function arreter(proc) {
  if (proc.pid === undefined) return;
  if (process.platform === "win32") {
    // `spawnSync` et non `spawn` : le script se termine dans la foulee, et un
    // taskkill lance en arriere-plan n'aurait pas le temps d'agir.
    spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }
  proc.kill();
}
