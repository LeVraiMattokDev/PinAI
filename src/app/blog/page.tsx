import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogView } from "@/components/views/BlogView";
import { publishedPosts, toDate } from "@/lib/blog";
import { FUSEAU } from "@/lib/dates";
import { langue } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { metaPage } from "@/lib/metadonnees";
import { T_BLOG } from "@/lib/textes/blog";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_BLOG[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/blog");
}

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const [posts, lng] = await Promise.all([publishedPosts(), langue()]);
  const t = T_BLOG[lng];
  // metaLine() écrit la date en français : l'article l'est, la page qui le
  // liste ne l'est pas toujours.
  const jour = new Intl.DateTimeFormat(localeIntl(lng), { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" });
  const meta = (p: (typeof posts)[number]) => {
    const date = toDate(p.publishedAt);
    return [date ? jour.format(date) : t.brouillon, p.author, p.readingTime].filter(Boolean).join(" · ");
  };

  return (
    <SiteShell active="blog">
      <BlogView
        posts={posts.map((p) => ({
          slug: p.slug,
          tag: p.tag,
          title: p.title,
          excerpt: p.excerpt,
          meta: meta(p),
          featured: p.featured,
        }))}
      />
    </SiteShell>
  );
}
