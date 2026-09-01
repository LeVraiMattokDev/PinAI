import "server-only";

/**
 * Étiquettes de cache.
 *
 * Les lectures publiques qui changent rarement — textes du site, forfaits,
 * articles, état des services — passent par `unstable_cache`. Sans cela,
 * chaque visite tape la base pour recomposer des pages identiques. Les routes
 * d'administration invalident l'étiquette concernée après écriture, donc une
 * modification est visible immédiatement.
 */
export const TAGS = {
  cms: "cms",
  plans: "plans",
  blog: "blog",
  status: "status",
  personas: "personas",
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];
