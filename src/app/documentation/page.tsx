import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { DocumentationView } from "@/components/views/DocumentationView";
import { metaLine, publishedDocumentation, toDate } from "@/lib/blog";
import { metaPage } from "@/lib/metadonnees";

export const dynamic = "force-dynamic";

export const metadata: Metadata = metaPage(
  "Documentation",
  "Guides pratiques pour utiliser PinAI, ses assistants, ses conversations et sa mémoire persistante.",
  "/documentation",
);

export default async function DocumentationPage() {
  const articles = await publishedDocumentation();
  const lastUpdated = articles
    .map((article) => toDate(article.updatedAt))
    .filter((date): date is Date => date !== null)
    .sort((a, b) => b.getTime() - a.getTime())[0];
  return (
    <SiteShell active="documentation">
      <DocumentationView
        lastUpdated={lastUpdated?.toISOString() ?? null}
        articles={articles.map((article) => ({
          slug: article.slug,
          category: article.tag,
          title: article.title,
          excerpt: article.excerpt,
          meta: metaLine(article),
          coverImage: article.coverImage,
        }))}
      />
    </SiteShell>
  );
}
