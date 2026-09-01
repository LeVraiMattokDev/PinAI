import "server-only";

import { prisma } from "@/lib/prisma";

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
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Ligne de métadonnées affichée sous un titre d'article. */
export function metaLine(post: {
  publishedAt: Date | null;
  author: string;
  readingTime: string | null;
}) {
  return [
    post.publishedAt ? dayFormat.format(post.publishedAt) : "Brouillon",
    post.author,
    post.readingTime,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function formatDate(date: Date | null) {
  return date ? dayFormat.format(date) : "Brouillon";
}

/** Articles publiés, l'article à la une en tête. */
export async function publishedPosts() {
  return prisma.blogPost.findMany({
    where: { isPublic: true, publishedAt: { not: null } },
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
  });
}

export async function postBySlug(slug: string) {
  return prisma.blogPost.findFirst({
    where: { slug, isPublic: true, publishedAt: { not: null } },
  });
}
