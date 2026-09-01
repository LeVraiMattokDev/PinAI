import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogView } from "@/components/views/BlogView";

export const metadata: Metadata = { title: "Blog" };

export default function BlogPage() {
  return (
    <SiteShell active="blog">
      <BlogView />
    </SiteShell>
  );
}
