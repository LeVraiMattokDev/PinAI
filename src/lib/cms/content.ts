import "server-only";

import { unstable_cache } from "next/cache";
import { TAGS } from "@/lib/cache";
import { docSpec } from "@/lib/cms/documents";
import { DEFAULTS_EN } from "@/lib/cms/documents-en";
import type { Langue } from "@/lib/langue-rules";
import { partieEditable } from "@/lib/cms/edition-rules";
import { prisma } from "@/lib/prisma";

/**
 * Lecture du contenu éditorial.
 *
 * Le contenu fait foi dans le code. La base ne recouvre que les champs que
 * la console peut encore modifier (`edition-rules.ts`), champ par champ :
 * modifier un réglage ne fait pas disparaître les autres.
 */
const readDocument = unstable_cache(
  async (key: string) => prisma.siteDocument.findUnique({ where: { key } }),
  ["site-document"],
  { tags: [TAGS.cms] }
);

/**
 * La langue se passe explicitement : le worker de PinBot lit aussi ces
 * documents, hors de toute requête, et n'a pas de cookie à consulter.
 */
export async function getDoc<T = Record<string, unknown>>(
  key: string,
  langue: Langue = "fr"
): Promise<T> {
  return (await getDocWithMeta<T>(key, langue)).data;
}

/**
 * Variante de lecture qui conserve la date éditoriale. Les pages publiques
 * n'en ont généralement pas besoin ; la documentation, elle, affiche une
 * indication transparente de sa dernière révision.
 */
export async function getDocWithMeta<T = Record<string, unknown>>(
  key: string,
  langue: Langue = "fr"
): Promise<{ data: T; updatedAt: Date | null }> {
  const spec = docSpec(key);
  // L'anglais recouvre le français champ par champ : un champ non traduit
  // reste lisible plutôt que de disparaître.
  const defaults: Record<string, unknown> = {
    ...((spec?.defaults ?? {}) as Record<string, unknown>),
    ...(langue === "en" ? DEFAULTS_EN[key] ?? {} : {}),
  };

  const row = await readDocument(key);
  // Seuls les champs encore éditables depuis la console recouvrent le code.
  const stored = partieEditable(
    key,
    row && typeof row.data === "object" && row.data !== null && !Array.isArray(row.data)
      ? (row.data as Record<string, unknown>)
      : {}
  );

  // Un champ vide ou absent retombe sur la valeur par défaut : on ne se
  // retrouve pas avec un titre blanc parce qu'il a été effacé par mégarde.
  const merged: Record<string, unknown> = { ...defaults };
  for (const [k, v] of Object.entries(stored)) {
    if (v === null || v === undefined) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    if (Array.isArray(v) && v.length === 0 && Array.isArray(defaults[k])) continue;
    merged[k] = v;
  }
  return { data: merged as T, updatedAt: row?.updatedAt ?? null };
}

/** Tous les documents, tels que la console doit les éditer. */
export async function getAllDocs() {
  const rows = await prisma.siteDocument.findMany();
  const stored = new Map(rows.map((r) => [r.key, r.data]));
  return { stored };
}
