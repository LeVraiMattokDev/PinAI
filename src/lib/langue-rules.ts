/**
 * La langue d'affichage, choisie à la même adresse pour tout le monde.
 *
 * Un choix explicite (le sélecteur, gardé dans un cookie) l'emporte ; sinon
 * le navigateur décide. Le français reste la langue par défaut : PinAI est
 * d'abord un produit romand, et un navigateur qui ne dit rien est plus
 * souvent celui d'un visiteur d'ici que d'un anglophone.
 */

export const LANGUES = ["fr", "en"] as const;
export type Langue = (typeof LANGUES)[number];
export const LANGUE_DEFAUT: Langue = "fr";
export const COOKIE_LANGUE = "pinai-langue";

export function estLangue(valeur: unknown): valeur is Langue {
  return typeof valeur === "string" && (LANGUES as readonly string[]).includes(valeur);
}

/**
 * Lit `Accept-Language` dans l'ordre de préférence du navigateur. Seul un
 * anglais préféré au français fait basculer : « de-CH, en » donne l'anglais,
 * « de-CH, fr, en » le français.
 */
export function langueDuNavigateur(entete: string | null | undefined): Langue {
  if (!entete) return LANGUE_DEFAUT;
  const prefs = entete
    .split(",")
    .map((morceau, rang) => {
      const [tag, ...params] = morceau.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const poids = q ? Number(q.slice(2)) : 1;
      return { base: tag.split("-")[0], poids: Number.isFinite(poids) ? poids : 0, rang };
    })
    .filter((p) => p.base && p.poids > 0)
    .sort((a, b) => b.poids - a.poids || a.rang - b.rang);
  for (const p of prefs) {
    if (p.base === "fr") return "fr";
    if (p.base === "en") return "en";
  }
  return LANGUE_DEFAUT;
}

export function langueDemandee(cookie: string | null | undefined, entete: string | null | undefined): Langue {
  return estLangue(cookie) ? cookie : langueDuNavigateur(entete);
}

/** Pour `Intl` : les dates et les nombres suivent la Suisse romande ou l'anglais britannique. */
export function localeIntl(langue: Langue): string {
  return langue === "en" ? "en-GB" : "fr-CH";
}
