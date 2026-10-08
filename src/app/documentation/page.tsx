import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { DocumentationView } from "@/components/views/DocumentationView";
import { metaLine, publishedDocumentation, toDate } from "@/lib/blog";
import { metaPage } from "@/lib/metadonnees";
import { textesServeur } from "@/lib/langue";
import { T_DOCUMENTATION } from "@/lib/textes/documentation";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await textesServeur(T_DOCUMENTATION);
  return metaPage(t.metaTitre, t.metaDescription, "/documentation");
}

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
