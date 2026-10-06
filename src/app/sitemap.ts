import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";
import { publishedDocumentation, publishedPosts, toDate } from "@/lib/blog";

/**
 * Le plan du site, pour les moteurs.
 *
 * Seules les pages publiques y figurent : celles de l'application demandent
 * une session, et les écrans nés d'un lien reçu par e-mail n'ont rien à faire
 * dans un index. Les articles viennent de la base, si bien qu'un billet publié
 * depuis la console entre dans le plan sans qu'on y pense.
 */

/** Les pages livrées avec l'application, et le soin qu'on leur porte. */
const PAGES: [chemin: string, priorite: number, frequence: "weekly" | "monthly" | "yearly"][] = [
  ["", 1, "weekly"],
  ["/produit", 0.9, "monthly"],
  ["/pincode", 0.9, "monthly"],
  ["/documentation", 0.8, "monthly"],
  ["/tarifs", 0.9, "monthly"],
  ["/assistants", 0.8, "monthly"],
  // Absentes du plan jusqu'ici, alors qu'elles sont publiques et indexables :
  // la page Équipes se visite sans compte, et l'API est une porte d'entrée.
  ["/teams", 0.8, "monthly"],
  // La documentation de l'API, seule page de la console sans session.
  // `/developpeurs`, longtemps listé ici, n'est plus qu'une redirection :
  // Google signale une adresse redirigée dans un plan comme une erreur.
  ["/console/documentation", 0.7, "monthly"],
  ["/blog", 0.8, "weekly"],
  ["/changelog", 0.6, "weekly"],
  ["/contact", 0.5, "yearly"],
  ["/statut", 0.4, "weekly"],
  ["/legal", 0.3, "yearly"],
];

// Comme le flux RSS : un article publié depuis la console doit entrer dans le
// plan sans attendre une reconstruction.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const [posts, documentation] = await Promise.all([
    publishedPosts(),
    publishedDocumentation(),
  ]);

  // La date du billet le plus récent vaut pour la liste : sans elle, /blog
  // paraîtrait figé alors qu'il change à chaque publication.
  const dernierBillet = posts
    .map((p) => toDate(p.updatedAt) ?? toDate(p.publishedAt))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return [
    ...PAGES.map(([chemin, priority, changeFrequency]) => ({
      url: `${base}${chemin}`,
      lastModified: chemin === "/blog" ? dernierBillet : undefined,
      changeFrequency,
      priority,
    })),
    ...posts.map((p) => ({
      url: `${base}/blog/${p.slug}`,
      lastModified: toDate(p.updatedAt) ?? toDate(p.publishedAt) ?? undefined,
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
    ...documentation.map((article) => ({
      url: `${base}/documentation/${article.slug}`,
      lastModified: toDate(article.updatedAt) ?? toDate(article.publishedAt) ?? undefined,
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
  ];
}
