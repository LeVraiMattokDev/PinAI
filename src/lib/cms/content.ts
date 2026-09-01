import "server-only";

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
export async function getDoc<T = Record<string, unknown>>(
  key: string
): Promise<T> {
  const spec = docSpec(key);
  const defaults = (spec?.defaults ?? {}) as Record<string, unknown>;

  const row = await prisma.siteDocument.findUnique({ where: { key } });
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
  return merged as T;
}

/** Tous les documents, tels que la console doit les éditer. */
export async function getAllDocs() {
  const rows = await prisma.siteDocument.findMany();
  const stored = new Map(rows.map((r) => [r.key, r.data]));
  return { stored };
}
