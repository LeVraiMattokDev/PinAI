import "server-only";

import { unstable_cache } from "next/cache";
import { TAGS } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { FUSEAU } from "@/lib/dates";

/** Bloc de contenu d'un article, tel que stocké en JSON. */
export type BodyBlock = { kind: "h" | "p" | "quote"; text: string };

export function readBody(raw: unknown): BodyBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((b) => {
    if (typeof b !== "object" || b === null) return [];
    const { kind, text } = b as { kind?: unknown; text?: unknown };
    if (typeof text !== "string" || !text.trim()) return [];
    return [
      {
        kind: kind === "h" || kind === "quote" ? kind : "p",
        text,
      } as BodyBlock,
    ];
  });
}

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * Les lectures passent par `unstable_cache`, qui sérialise en JSON : au
 * deuxième appel, une date revient sous forme de chaîne. Tout ce qui manipule
 * une date issue du cache doit donc la reconstruire.
 */
export type MaybeDate = Date | string | null;

export function toDate(value: MaybeDate): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Ligne de métadonnées affichée sous un titre d'article. */
export function metaLine(post: {
  publishedAt: MaybeDate;
  author: string;
  readingTime: string | null;
}) {
  return [formatDate(post.publishedAt), post.author, post.readingTime]
    .filter(Boolean)
    .join(" · ");
}

export function formatDate(date: MaybeDate) {
  const d = toDate(date);
  return d ? dayFormat.format(d) : "Brouillon";
}

/** Articles publiés, l'article à la une en tête. */
export const publishedPosts = unstable_cache(
  async () =>
    prisma.blogPost.findMany({
      where: { isPublic: true, publishedAt: { not: null } },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
    }),
  ["blog-published"],
  { tags: [TAGS.blog] }
);

export const postBySlug = unstable_cache(
  async (slug: string) =>
    prisma.blogPost.findFirst({
      where: { slug, isPublic: true, publishedAt: { not: null } },
    }),
  ["blog-post"],
  { tags: [TAGS.blog] }
);
