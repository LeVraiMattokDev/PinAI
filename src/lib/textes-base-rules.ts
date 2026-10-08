import type { Langue } from "@/lib/langue-rules";

/**
 * Les textes saisis dans la console (forfaits, assistants) ont une colonne
 * anglaise à côté de la française. Une colonne anglaise vide retombe sur le
 * français : une page anglaise avec une accroche française vaut mieux qu'une
 * carte sans accroche.
 */

/** Les libellés de période connus ; un libellé inventé dans la console reste tel quel. */
const PERIODES_EN: Record<string, string> = {
  "/ mois": "/ month",
  "/mois": "/ month",
  "par mois": "per month",
  "/ an": "/ year",
  "/an": "/ year",
  "par an": "per year",
  "à l'année": "per year",
};

export function periodeEnLangue(libelle: string | null | undefined, langue: Langue): string | null {
  if (!libelle) return libelle ?? null;
  return langue === "en" ? PERIODES_EN[libelle.trim()] ?? libelle : libelle;
}

export function texteEnLangue(fr: string | null | undefined, en: string | null | undefined, langue: Langue): string | null {
  return langue === "en" && en?.trim() ? en : fr ?? null;
}

export function listeEnLangue(fr: string[], en: string[] | null | undefined, langue: Langue): string[] {
  return langue === "en" && en && en.length > 0 ? en : fr;
}

/** Un forfait tel qu'une page le montre, dans la langue de la visite. */
export function forfaitEnLangue<
  T extends {
    tagline: string | null;
    taglineEn?: string | null;
    features: string[];
    featuresEn?: string[] | null;
    badge: string | null;
    badgeEn?: string | null;
    perLabel: string;
    perLabelYearly?: string | null;
  },
>(plan: T, langue: Langue): T {
  return {
    ...plan,
    tagline: texteEnLangue(plan.tagline, plan.taglineEn, langue),
    features: listeEnLangue(plan.features, plan.featuresEn, langue),
    badge: texteEnLangue(plan.badge, plan.badgeEn, langue),
    perLabel: periodeEnLangue(plan.perLabel, langue) ?? plan.perLabel,
    perLabelYearly: periodeEnLangue(plan.perLabelYearly, langue),
  };
}
