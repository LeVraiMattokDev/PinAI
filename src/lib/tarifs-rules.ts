/**
 * Ce que la page Tarifs dit des forfaits sans jamais montrer un montant.
 *
 * Le budget de modèle ne doit pas atteindre le navigateur : la page ne
 * publie donc que des rapports entre forfaits, calculés ici, côté serveur.
 */

import type { Langue } from "@/lib/langue-rules";

/**
 * Le volume de chaque forfait, rapporté au plus petit budget publié.
 *
 * `0` veut dire « illimité » sur un forfait, pas « rien ». Sans aucun budget
 * borné, il n'y a pas de référence et la ligne disparaît.
 */
export function volumesRelatifs(budgets: number[], langue: Langue = "fr"): (string | null)[] {
  const bornes = budgets.filter((b) => Number.isFinite(b) && b > 0);
  if (bornes.length === 0) return budgets.map(() => null);
  const base = Math.min(...bornes);
  return budgets.map((b) => {
    if (!Number.isFinite(b) || b < 0) return null;
    if (b === 0) return langue === "en" ? "Unlimited" : "Illimité";
    const r = b / base;
    // Une décimale tant qu'elle se lit : « ×3,4 » dit plus que « ×3 », mais
    // « ×101,2 » ne dit rien de plus que « ×101 ».
    const texte = r < 10 ? (Math.round(r * 10) / 10).toString().replace(".", langue === "en" ? "." : ",") : Math.round(r).toString();
    return `×${texte}`;
  });
}

/** Ce que l'on gagne à payer à l'année, en pourcentage entier. */
export function remiseAnnuelle(mensuelCents: number, annuelCents: number | null): number | null {
  if (annuelCents === null || mensuelCents <= 0 || annuelCents >= mensuelCents) return null;
  return Math.round((1 - annuelCents / mensuelCents) * 100);
}
