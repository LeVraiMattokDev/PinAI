import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogView } from "@/components/views/BlogView";
import { metaLine, publishedPosts } from "@/lib/blog";

export const metadata: Metadata = { title: "Blog" };

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await publishedPosts();

  return (
    <SiteShell active="blog">
      <BlogView
        posts={posts.map((p) => ({
          slug: p.slug,
          tag: p.tag,
          title: p.title,
          excerpt: p.excerpt,
          meta: metaLine(p),
          featured: p.featured,
        }))}
      />
    </SiteShell>
  );
}
