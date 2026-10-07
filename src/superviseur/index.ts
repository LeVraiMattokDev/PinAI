import { execFile, spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { availableParallelism } from "node:os";
import {
  argumentsCreation,
  argumentsReseau,
  empreinteDe,
  ETIQUETTE_CONFIG,
  IMAGE,
  identifiantSur,
  limitesDepuis,
  nomConteneur,
  nomReseau,
  nomVolume,
  portPublie,
} from "@/lib/pinbot/conteneur-rules";

/** PINBOT_CPUS, PINBOT_MEMOIRE_MO, PINBOT_PARTAGE_MO, dans superviseur.env. */
const LIMITES = limitesDepuis(process.env, availableParallelism());

/**
 * Le superviseur des ordinateurs de PinBot.
 *
 * C'est le seul processus qui parle à Docker. Il tourne sous un utilisateur
 * Unix à lui, membre du groupe `docker` ; le site et le worker n'y sont pas,
 * et passent par lui, avec un jeton, sur la boucle locale. Un défaut dans le
 * site ne donne donc pas la main sur Docker — l'équivalent d'un accès root.
 *
 *   node --import tsx src/superviseur/index.ts   (voir pinbot/superviseur/)
 *
 * Il ne connaît que des identifiants de compte, jamais une commande Docker
 * venue de l'extérieur : les seuls gestes possibles sont allumer, exécuter
 * dans le conteneur, éteindre et détruire. Adapté du superviseur de Rakazo
 * (Apache-2.0), réécrit sur la ligne de commande Docker.
 */

const JETON = process.env.PINBOT_SUPERVISEUR_JETON ?? "";
const PORT = Number(process.env.PINBOT_SUPERVISEUR_PORT ?? 7091);
const SORTIE_MAX = 4 * 1024 * 1024;
const ERREUR_MAX = 64 * 1024;

if (JETON.length < 32) {
  console.error("PINBOT_SUPERVISEUR_JETON manque ou fait moins de 32 caractères : le superviseur refuse de démarrer.");
  process.exit(1);
}

function docker(args: string[], delaiMs = 60_000): Promise<{ code: number; sortie: string; erreur: string }> {
  return new Promise((resoudre) => {
    execFile("docker", args, { timeout: delaiMs, maxBuffer: 1024 * 1024 }, (err, sortie, erreur) => {
      const code = err && typeof (err as NodeJS.ErrnoException).code === "number" ? Number((err as NodeJS.ErrnoException).code) : err ? 1 : 0;
      resoudre({ code, sortie: String(sortie), erreur: String(erreur) });
    });
  });
}

async function etat(userId: string): Promise<"absent" | "allume" | "eteint"> {
  const r = await docker(["inspect", "--format", "{{.State.Running}}", nomConteneur(userId)]);
  if (r.code !== 0) return "absent";
  return r.sortie.trim() === "true" ? "allume" : "eteint";
}

async function port(userId: string): Promise<number | null> {
  const r = await docker(["port", nomConteneur(userId), "6080/tcp"]);
  return r.code === 0 ? portPublie(r.sortie) : null;
}

/**
 * Un ordinateur éteint dont la configuration a changé (image, limites) est
 * recréé plutôt que redémarré. On ne touche pas à un ordinateur allumé : il
 * sera à jour à sa prochaine mise en veille. Le volume du dossier reste.
 */
async function aJour(userId: string): Promise<boolean> {
  // L'image se compare par identifiant, pas par nom : reconstruire
  // `pinbot-ordinateur:2` garde le nom et change le contenu.
  const [conteneur, image] = await Promise.all([
    docker(["inspect", "--format", `{{.Image}} {{ index .Config.Labels "${ETIQUETTE_CONFIG}" }}`, nomConteneur(userId)]),
    docker(["image", "inspect", "--format", "{{.Id}}", IMAGE]),
  ]);
  if (conteneur.code !== 0) return false;
  const [imageDuConteneur, empreinte] = conteneur.sortie.trim().split(" ");
  const imageActuelle = image.code === 0 ? image.sortie.trim() : imageDuConteneur;
  return imageDuConteneur === imageActuelle && empreinte === empreinteDe(argumentsCreation(userId, LIMITES));
}

async function allumer(userId: string) {
  let actuel = await etat(userId);
  if (actuel === "eteint" && !(await aJour(userId))) {
    const r = await docker(["rm", "--force", nomConteneur(userId)], 60_000);
    if (r.code !== 0) throw new Error(`Ancien ordinateur non retiré : ${r.erreur.trim()}`);
    actuel = "absent";
  }
  if (actuel === "absent") {
    const reseau = await docker(["network", "inspect", nomReseau(userId)]);
    if (reseau.code !== 0) {
      const cree = await docker(argumentsReseau(userId));
      if (cree.code !== 0) throw new Error(`Réseau non créé : ${cree.erreur.trim()}`);
    }
    const r = await docker(argumentsCreation(userId, LIMITES), 120_000);
    if (r.code !== 0) throw new Error(`Ordinateur non créé : ${r.erreur.trim()}`);
  } else if (actuel === "eteint") {
    const r = await docker(["start", nomConteneur(userId)]);
    if (r.code !== 0) throw new Error(`Ordinateur non démarré : ${r.erreur.trim()}`);
  }
  // L'écran et le navigateur prennent quelques secondes : on attend que
  // websockify réponde avant de dire que l'ordinateur est prêt.
  for (let i = 0; i < 60; i++) {
    const p = await port(userId);
    if (p) {
      const pret = await executer(userId, ["bash", "-c", "xdpyinfo >/dev/null 2>&1 && pgrep -f websockify >/dev/null"], undefined, 5_000);
      if (pret.code === 0) return { port: p };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("L'ordinateur ne répond pas après démarrage.");
}

function executer(
  userId: string,
  argv: string[],
  entree: string | Buffer | undefined,
  delaiMs: number,
  binaire = false
): Promise<{ code: number; sortie: string; erreur: string; tronque: boolean }> {
  return new Promise((resoudre) => {
    const enfant = spawn("docker", [
      "exec",
      "-i",
      "--user",
      "1000:1000",
      "--workdir",
      "/home/pinbot",
      "-e",
      "PINBOT_ARGS_STDIN=1",
      nomConteneur(userId),
      ...argv,
    ]);
    const morceaux: Buffer[] = [];
    let taille = 0;
    let tronque = false;
    let erreur = "";
    enfant.stdout.on("data", (b: Buffer) => {
      if (taille >= SORTIE_MAX) {
        tronque = true;
        return;
      }
      morceaux.push(b);
      taille += b.length;
    });
    enfant.stderr.on("data", (b: Buffer) => {
      if (erreur.length < ERREUR_MAX) erreur += b.toString("utf8");
    });
    const minuterie = setTimeout(() => {
      tronque = true;
      enfant.kill("SIGKILL");
    }, delaiMs);
    enfant.on("close", (code) => {
      clearTimeout(minuterie);
      const brut = Buffer.concat(morceaux).subarray(0, SORTIE_MAX);
      resoudre({
        code: code ?? 1,
        sortie: binaire ? brut.toString("base64") : brut.toString("utf8"),
        erreur: erreur.slice(0, ERREUR_MAX),
        tronque,
      });
    });
    if (entree !== undefined) enfant.stdin.end(entree);
    else enfant.stdin.end();
  });
}

async function eteindre(userId: string) {
  await docker(["stop", "--time", "5", nomConteneur(userId)], 30_000);
}

async function detruire(userId: string) {
  await docker(["rm", "--force", nomConteneur(userId)], 60_000);
  await docker(["volume", "rm", "--force", nomVolume(userId)], 60_000);
  await docker(["network", "rm", nomReseau(userId)], 30_000);
}

function autorise(req: IncomingMessage) {
  const recu = Buffer.from(String(req.headers.authorization ?? "").replace(/^Bearer /, ""));
  const attendu = Buffer.from(JETON);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

async function lireCorps(req: IncomingMessage): Promise<Record<string, unknown>> {
  const morceaux: Buffer[] = [];
  let taille = 0;
  for await (const m of req) {
    taille += (m as Buffer).length;
    if (taille > 8 * 1024 * 1024) throw new Error("Corps trop volumineux.");
    morceaux.push(m as Buffer);
  }
  const texte = Buffer.concat(morceaux).toString("utf8");
  return texte ? JSON.parse(texte) : {};
}

function repondre(res: ServerResponse, statut: number, corps: unknown) {
  res.writeHead(statut, { "Content-Type": "application/json" });
  res.end(JSON.stringify(corps));
}

const serveur = createServer(async (req, res) => {
  try {
    if (req.url === "/sante") return repondre(res, 200, { ok: true });
    if (!autorise(req)) return repondre(res, 401, { erreur: "Jeton refusé." });

    const m = /^\/ordinateurs\/([^/]+)(?:\/(allumer|executer|eteindre))?$/.exec(req.url ?? "");
    if (!m) return repondre(res, 404, { erreur: "Route inconnue." });
    const userId = identifiantSur(decodeURIComponent(m[1]));
    const action = m[2];

    if (req.method === "GET" && !action) {
      return repondre(res, 200, { etat: await etat(userId), port: await port(userId) });
    }
    if (req.method === "POST" && action === "allumer") {
      return repondre(res, 200, await allumer(userId));
    }
    if (req.method === "POST" && action === "executer") {
      const corps = await lireCorps(req);
      const argv = corps.argv;
      if (!Array.isArray(argv) || argv.length === 0 || !argv.every((a) => typeof a === "string")) {
        return repondre(res, 400, { erreur: "argv invalide." });
      }
      const delai = Math.min(Math.max(Number(corps.delaiMs ?? 60_000), 1_000), 600_000);
      // Un fichier déposé par l'utilisateur arrive en base64 : il peut être binaire.
      const entree =
        typeof corps.entreeBase64 === "string"
          ? Buffer.from(corps.entreeBase64, "base64")
          : typeof corps.entree === "string"
            ? corps.entree
            : undefined;
      return repondre(res, 200, await executer(userId, argv as string[], entree, delai, corps.binaire === true));
    }
    if (req.method === "POST" && action === "eteindre") {
      await eteindre(userId);
      return repondre(res, 200, { ok: true });
    }
    if (req.method === "DELETE" && !action) {
      await detruire(userId);
      return repondre(res, 200, { ok: true });
    }
    return repondre(res, 405, { erreur: "Méthode refusée." });
  } catch (erreur) {
    repondre(res, 500, { erreur: erreur instanceof Error ? erreur.message : String(erreur) });
  }
});

// Boucle locale seulement : rien hors de la machine ne doit pouvoir l'atteindre.
serveur.listen(PORT, "127.0.0.1", () => {
  console.log(`Superviseur PinBot sur 127.0.0.1:${PORT}`);
});
