import "server-only";

import { unstable_cache } from "next/cache";
import { TAGS } from "@/lib/cache";
import { docSpec } from "@/lib/cms/documents";
import { prisma } from "@/lib/prisma";

/**
 * Lecture du contenu éditorial.
 *
 * Le contenu par défaut est celui livré avec l'application ; ce qui est
 * enregistré en base le recouvre champ par champ. Résultat : une page
 * n'est jamais vide, même sur une base fraîche, et modifier un seul champ
 * depuis la console ne fait pas disparaître les autres.
 */
const readDocument = unstable_cache(
  async (key: string) => prisma.siteDocument.findUnique({ where: { key } }),
  ["site-document"],
  { tags: [TAGS.cms] }
);

export async function getDoc<T = Record<string, unknown>>(
  key: string
): Promise<T> {
  return (await getDocWithMeta<T>(key)).data;
}

/**
 * Variante de lecture qui conserve la date éditoriale. Les pages publiques
 * n'en ont généralement pas besoin ; la documentation, elle, affiche une
 * indication transparente de sa dernière révision.
 */
export async function getDocWithMeta<T = Record<string, unknown>>(
  key: string
): Promise<{ data: T; updatedAt: Date | null }> {
  const spec = docSpec(key);
  const defaults = (spec?.defaults ?? {}) as Record<string, unknown>;

  const row = await readDocument(key);
  const stored =
    row && typeof row.data === "object" && row.data !== null && !Array.isArray(row.data)
      ? (row.data as Record<string, unknown>)
      : {};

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
