import "server-only";

import { createHmac } from "node:crypto";
import { creerDefi, lireSolution, verifierSolution, DUREE_DEFI_MS, type Defi } from "@/lib/captcha-rules";

/**
 * Le secret des défis, dérivé d'AUTH_SECRET plutôt qu'une variable de plus à
 * poser sur le serveur. Dérivé, et non repris tel quel : une signature de
 * défi ne doit rien pouvoir dire de celle des sessions.
 */
function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET manquant : vérification anti-robot impossible.");
  return createHmac("sha256", s).update("pinai-captcha").digest("hex");
}

/**
 * Les solutions déjà présentées, jusqu'à leur échéance.
 *
 * Sans elle, une seule solution servirait mille inscriptions. En mémoire,
 * comme la limitation de débit : une seule instance tourne (voir ratelimit).
 */
const utilisees = new Map<string, number>();

function purger(maintenant: number) {
  for (const [cle, fin] of utilisees) if (fin < maintenant) utilisees.delete(cle);
}

export function nouveauDefi(): Defi {
  return creerDefi(secret(), Date.now());
}

/** Vrai si la solution est juste, encore valable, et jamais présentée. */
export function captchaValide(valeur: unknown): boolean {
  const maintenant = Date.now();
  purger(maintenant);
  const solution = lireSolution(valeur);
  if (!verifierSolution(secret(), solution, maintenant).ok || !solution) return false;
  if (utilisees.has(solution.signature)) return false;
  utilisees.set(solution.signature, maintenant + DUREE_DEFI_MS);
  return true;
}
