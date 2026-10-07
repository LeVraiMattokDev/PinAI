import { createHash } from "node:crypto";

/**
 * Comment l'ordinateur d'un compte est créé : noms, réseau, limites.
 *
 * Module pur, partagé par le superviseur (qui le traduit en commande Docker)
 * et les tests. C'est ici que se joue l'isolement, puisque Docker tourne dans
 * la même machine que le site — choix de Mathys. D'où, sur chaque conteneur :
 * utilisateur non-root, toutes les capacités Linux retirées, aucune
 * escalade, mémoire, processeur et nombre de processus bornés, un réseau à
 * lui, et un seul volume monté : son dossier. Le dossier du site, le socket
 * Docker et le `.env` ne sont jamais montés.
 *
 * Adapté de computer-spec.ts de Rakazo (Apache-2.0).
 */

export const IMAGE = process.env.PINBOT_IMAGE ?? "pinai/pinbot-ordinateur:2";

/** Préfixe des ponts réseau, sur lequel portent les règles iptables. */
export const PREFIXE_PONT = "pbc";

export type Limites = { memoireMo: number; cpus: number; processus: number; partageMo: number };

/**
 * Un seul cœur ne suffisait pas : Chromium le partageait avec l'écran
 * virtuel et les serveurs d'affichage, et Gmail ou YouTube se traînaient.
 * `--cpus` est un plafond, pas une réservation : deux ordinateurs à deux
 * cœurs ne bloquent rien quand ils sont au repos. La mémoire partagée sert
 * à Chromium au lieu du disque (voir pinbot-navigateur).
 */
export const LIMITES_PAR_DEFAUT: Limites = { memoireMo: 1536, cpus: 2, processus: 512, partageMo: 512 };

/**
 * Les limites réglées dans l'environnement du superviseur. Docker refuse de
 * créer un conteneur qui demande plus de cœurs que la machine n'en a : le
 * plafond est ramené à ce qu'elle possède.
 */
export function limitesDepuis(env: Record<string, string | undefined>, coeurs: number): Limites {
  const nombre = (valeur: string | undefined, defaut: number) => {
    const n = Number(valeur);
    return valeur && Number.isFinite(n) && n > 0 ? n : defaut;
  };
  return {
    memoireMo: nombre(env.PINBOT_MEMOIRE_MO, LIMITES_PAR_DEFAUT.memoireMo),
    cpus: Math.min(nombre(env.PINBOT_CPUS, LIMITES_PAR_DEFAUT.cpus), Math.max(1, coeurs)),
    processus: LIMITES_PAR_DEFAUT.processus,
    partageMo: nombre(env.PINBOT_PARTAGE_MO, LIMITES_PAR_DEFAUT.partageMo),
  };
}

/**
 * L'étiquette qui porte l'empreinte de la configuration d'un conteneur.
 *
 * Un ordinateur créé ne faisait ensuite que redémarrer : il gardait à vie
 * l'image et les limites de sa création, et aucune amélioration ne
 * l'atteignait. Le superviseur compare cette empreinte à la configuration du
 * moment, et recrée le conteneur quand elles diffèrent — le dossier, sur son
 * propre volume, reste.
 */
export const ETIQUETTE_CONFIG = "pinai.pinbot.config";

export function empreinteDe(args: string[]): string | null {
  for (let i = 0; i < args.length - 1; i++) {
    if (args[i] === "--label" && args[i + 1].startsWith(`${ETIQUETTE_CONFIG}=`)) {
      return args[i + 1].slice(ETIQUETTE_CONFIG.length + 1);
    }
  }
  return null;
}

/**
 * Résolveurs DNS imposés aux ordinateurs, s'il y en a.
 *
 * Vide par défaut : le relais DNS de Docker interroge alors le résolveur de
 * la machine depuis l'hôte, ce que le pare-feu des conteneurs ne bloque pas.
 * Des résolveurs publics (`PINBOT_DNS=1.1.1.1,9.9.9.9`) évitent de dépendre du
 * résolveur local, mais certains réseaux bloquent le port 53 vers l'extérieur :
 * c'était le cas du poste de développement.
 */
export const DNS = (process.env.PINBOT_DNS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter((s) => /^[0-9a-f.:]+$/i.test(s));

/**
 * L'identifiant d'un compte, tel qu'on accepte de l'écrire dans un nom de
 * conteneur. Les identifiants de PinAI sont des cuid : tout le reste est
 * refusé, sans quoi un nom forgé pourrait viser le conteneur d'un autre.
 */
export function identifiantSur(userId: string): string {
  if (!/^[a-z0-9]{8,40}$/i.test(userId)) throw new Error("Identifiant de compte refusé.");
  return userId.toLowerCase();
}

const empreinte = (userId: string, n: number) =>
  createHash("sha256").update(identifiantSur(userId)).digest("hex").slice(0, n);

export const nomConteneur = (userId: string) => `pinbot-${identifiantSur(userId)}`;
export const nomVolume = (userId: string) => `pinbot-dossier-${identifiantSur(userId)}`;
export const nomReseau = (userId: string) => `pinbot-reseau-${empreinte(userId, 12)}`;
/** Nom d'interface Linux : quinze caractères au plus. */
export const nomPont = (userId: string) => `${PREFIXE_PONT}${empreinte(userId, 10)}`;

export function argumentsReseau(userId: string): string[] {
  return [
    "network",
    "create",
    "--driver",
    "bridge",
    "--label",
    "pinai.pinbot=1",
    "-o",
    `com.docker.network.bridge.name=${nomPont(userId)}`,
    // Un seul conteneur par réseau, mais on ferme quand même la porte.
    "-o",
    "com.docker.network.bridge.enable_icc=false",
    nomReseau(userId),
  ];
}

export function argumentsCreation(userId: string, limites: Limites = LIMITES_PAR_DEFAUT): string[] {
  const memoire = `${Math.max(512, Math.floor(limites.memoireMo))}m`;
  const args = [
    "run",
    "--detach",
    "--name",
    nomConteneur(userId),
    "--hostname",
    "pinbot",
    "--label",
    "pinai.pinbot=1",
    "--label",
    `pinai.pinbot.compte=${identifiantSur(userId)}`,
    "--user",
    "1000:1000",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges:true",
    "--memory",
    memoire,
    // Pas d'échange sur disque : la limite de mémoire en est vraiment une.
    "--memory-swap",
    memoire,
    "--cpus",
    String(Math.max(0.25, limites.cpus)),
    "--pids-limit",
    String(Math.max(64, Math.floor(limites.processus))),
    "--shm-size",
    `${Math.max(64, Math.floor(limites.partageMo))}m`,
    "--network",
    nomReseau(userId),
    ...DNS.flatMap((serveur) => ["--dns", serveur]),
    // L'écran n'est publié que sur la boucle locale de la machine : seule la
    // passerelle d'écran, qui vérifie un jeton, s'y connecte.
    "--publish",
    "127.0.0.1::6080",
    "--mount",
    `type=volume,source=${nomVolume(userId)},target=/home/pinbot`,
    "--restart",
    "no",
    IMAGE,
  ];
  // L'empreinte porte sur tout le reste de la commande, image comprise.
  const empreinte = createHash("sha256").update(args.join("\0")).digest("hex").slice(0, 16);
  args.splice(2, 0, "--label", `${ETIQUETTE_CONFIG}=${empreinte}`);
  return args;
}

/** Ce que `docker port` renvoie, réduit au port de la machine. */
export function portPublie(sortie: string): number | null {
  for (const ligne of sortie.split(/\r?\n/)) {
    const m = /^127\.0\.0\.1:(\d{2,5})$/.exec(ligne.trim());
    if (m) return Number(m[1]);
  }
  return null;
}
