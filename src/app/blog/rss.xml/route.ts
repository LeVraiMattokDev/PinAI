import { publishedPosts, toDate } from "@/lib/blog";
import { appUrl } from "@/lib/app-url";

/** Échappe les caractères interdits dans un document XML. */
function xml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Flux RSS des articles publiés. */
export async function GET() {
  const base = appUrl();
  const posts = await publishedPosts();

  const items = posts
    .map((p) =>
      [
        "    <item>",
        `      <title>${xml(p.title)}</title>`,
        `      <link>${base}/blog/${p.slug}</link>`,
        `      <guid isPermaLink="true">${base}/blog/${p.slug}</guid>`,
        `      <description>${xml(p.excerpt)}</description>`,
        `      <category>${xml(p.tag)}</category>`,
        toDate(p.publishedAt)
          ? `      <pubDate>${toDate(p.publishedAt)!.toUTCString()}</pubDate>`
          : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n")
    )
    .join("\n");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>PinAI, le blog</title>
    <link>${base}/blog</link>
    <description>Notes sur la conversation, la mémoire et la construction de PinAI.</description>
    <language>fr</language>
${items}
  </channel>
</rss>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
