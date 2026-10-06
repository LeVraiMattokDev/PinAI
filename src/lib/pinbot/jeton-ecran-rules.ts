import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Les jetons d'accès à l'écran d'un ordinateur.
 *
 * L'app les délivre, la passerelle d'écran les vérifie : ils portent tout ce
 * qu'il faut pour relier un navigateur à un conteneur précis — le compte, le
 * port local de son écran, la lecture seule ou la main, la génération de
 * l'ordinateur et le bail de prise en main — chiffrés et authentifiés
 * (AES-256-GCM). Un jeton modifié ne s'ouvre pas ; un jeton d'une
 * génération passée ou d'un bail rendu est refusé par la passerelle, qui
 * relit la base. Idée reprise de screen-capability.ts de Rakazo (Apache-2.0).
 */

export type ContenuJeton = {
  /** Compte. */
  u: string;
  /** Port local de l'écran (websockify), tel que publié par Docker. */
  p: number;
  /** Lecture seule ou prise en main. */
  m: "vue" | "controle";
  /** Génération de l'ordinateur au moment de la délivrance. */
  g: number;
  /** Bail de prise en main, pour un jeton `controle`. */
  b?: string;
  /** Échéance, en millisecondes. */
  e: number;
};

export const DUREE_JETON_MS = 60 * 60_000;

const cle = (secret: string) => createHash("sha256").update(`pinbot-ecran:${secret}`).digest();

export function sceller(contenu: ContenuJeton, secret: string): string {
  const iv = randomBytes(12);
  const chiffre = createCipheriv("aes-256-gcm", cle(secret), iv);
  const corps = Buffer.concat([chiffre.update(JSON.stringify(contenu), "utf8"), chiffre.final()]);
  return Buffer.concat([iv, chiffre.getAuthTag(), corps]).toString("base64url");
}

/** Le contenu d'un jeton valide et non échu, ou null. */
export function ouvrir(jeton: string, secret: string, maintenant = Date.now()): ContenuJeton | null {
  try {
    const brut = Buffer.from(jeton, "base64url");
    if (brut.length < 29) return null;
    const dechiffre = createDecipheriv("aes-256-gcm", cle(secret), brut.subarray(0, 12));
    dechiffre.setAuthTag(brut.subarray(12, 28));
    const texte = Buffer.concat([dechiffre.update(brut.subarray(28)), dechiffre.final()]).toString("utf8");
    const c = JSON.parse(texte) as ContenuJeton;
    if (typeof c.e !== "number" || c.e < maintenant) return null;
    if (c.m !== "vue" && c.m !== "controle") return null;
    if (!Number.isInteger(c.p) || c.p < 1024 || c.p > 65535) return null;
    if (c.m === "controle" && !c.b) return null;
    return c;
  } catch {
    return null;
  }
}
