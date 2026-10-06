import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * La vérification anti-robot de la connexion et de l'inscription.
 *
 * Une preuve de travail, sur le principe d'ALTCHA, plutôt qu'un captcha
 * tiers : rien ne part chez Google ou Cloudflare, et personne n'a d'images à
 * déchiffrer. Le serveur choisit un nombre, n'en publie que l'empreinte, et
 * le navigateur doit le retrouver en essayant tous les nombres jusqu'au
 * maximum. Pour une personne, c'est une demi-seconde à l'ouverture de la
 * page ; pour qui crée des comptes par milliers, c'est un coût par tentative.
 * Ça ne remplace pas la limitation de débit, ça la renchérit.
 *
 * Le serveur ne garde rien entre la question et la réponse : la signature
 * suffit à prouver qu'il a bien posé ce défi, et l'échéance est dans le sel,
 * donc signée avec lui.
 */

/** Assez pour coûter, trop peu pour faire attendre un vieux téléphone. */
export const NOMBRE_MAX = 60_000;
export const DUREE_DEFI_MS = 10 * 60_000;

export type Defi = { algorithme: "SHA-256"; sel: string; defi: string; max: number; signature: string };
export type Solution = { sel: string; nombre: number; signature: string };

const empreinte = (texte: string) => createHash("sha256").update(texte).digest("hex");
const signer = (secret: string, defi: string) => createHmac("sha256", secret).update(defi).digest("hex");

export function creerDefi(
  secret: string,
  maintenant: number,
  nombre = randomBytes(4).readUInt32BE() % (NOMBRE_MAX + 1),
  hasard = randomBytes(12).toString("hex"),
): Defi {
  const sel = `${hasard}.${maintenant + DUREE_DEFI_MS}`;
  const defi = empreinte(sel + nombre);
  return { algorithme: "SHA-256", sel, defi, max: NOMBRE_MAX, signature: signer(secret, defi) };
}

/** Ce que le formulaire envoie : la solution, encodée en un seul champ. */
export function lireSolution(valeur: unknown): Solution | null {
  if (typeof valeur !== "string" || valeur.length > 1_000) return null;
  try {
    const s = JSON.parse(Buffer.from(valeur, "base64").toString("utf8"));
    if (typeof s?.sel !== "string" || typeof s?.signature !== "string" || !Number.isInteger(s?.nombre)) return null;
    return { sel: s.sel, nombre: s.nombre, signature: s.signature };
  } catch {
    return null;
  }
}

export type Verdict = { ok: true } | { ok: false; raison: "illisible" | "expire" | "faux" };

export function verifierSolution(secret: string, solution: Solution | null, maintenant: number): Verdict {
  if (!solution) return { ok: false, raison: "illisible" };
  const echeance = Number(solution.sel.split(".").pop());
  if (!Number.isFinite(echeance) || echeance < maintenant) return { ok: false, raison: "expire" };
  if (solution.nombre < 0 || solution.nombre > NOMBRE_MAX) return { ok: false, raison: "faux" };
  const attendue = Buffer.from(signer(secret, empreinte(solution.sel + solution.nombre)), "hex");
  const recue = Buffer.from(solution.signature, "hex");
  if (recue.length !== attendue.length || !timingSafeEqual(recue, attendue)) return { ok: false, raison: "faux" };
  return { ok: true };
}
