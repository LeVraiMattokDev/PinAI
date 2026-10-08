import type { Metadata } from "next";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
import {
  article as balisageArticle,
  filDAriane,
  jsonLd,
} from "@/lib/donnees-structurees";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import { documentationBySlug, formatDate, readBody, toDate } from "@/lib/blog";
import { IMAGE_APERCU, OG_COMMUN, titreComplet, titreDePage } from "@/lib/metadonnees";
import { c, f, line } from "@/lib/theme";
import { textesServeur } from "@/lib/langue";
import { T_DOCUMENTATION } from "@/lib/textes/documentation";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = await documentationBySlug((await params).slug);
  if (!article) return { title: (await textesServeur(T_DOCUMENTATION)).introuvable };
  return {
    title: titreDePage(article.title),
    description: article.excerpt,
    alternates: { canonical: `/documentation/${article.slug}` },
    openGraph: {
      ...OG_COMMUN,
      type: "article",
      title: titreComplet(article.title),
      description: article.excerpt,
      url: `/documentation/${article.slug}`,
      publishedTime: toDate(article.publishedAt)?.toISOString(),
      modifiedTime: toDate(article.updatedAt)?.toISOString(),
      tags: [article.tag],
      images: [IMAGE_APERCU],
    },
  };
}

export default async function DocumentationArticlePage({ params }: Params) {
  const article = await documentationBySlug((await params).slug);
  if (!article) notFound();
  const t = await textesServeur(T_DOCUMENTATION);
  const body = readBody(article.body);
  const anchor = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const headings = body.filter((block) => block.kind === "h").map((block) => block.text);
  const coverWidths = { compact: 520, normal: 760, wide: 1050 } as const;
  const coverWidth = coverWidths[article.coverSize === "compact" || article.coverSize === "wide" ? article.coverSize : "normal"];

  return (
    <SiteShell active="documentation">
      <DonneesStructurees>
        {jsonLd(
          balisageArticle({
            type: "TechArticle",
            titre: article.title,
            description: article.excerpt,
            chemin: `/documentation/${article.slug}`,
            publieLe: toDate(article.publishedAt)?.toISOString() ?? null,
            modifieLe: toDate(article.updatedAt)?.toISOString() ?? null,
          }),
        )}
      </DonneesStructurees>
      <DonneesStructurees>
        {jsonLd(
          filDAriane([
            { nom: t.accueil, chemin: "/" },
            { nom: t.metaTitre, chemin: "/documentation" },
            { nom: article.title, chemin: `/documentation/${article.slug}` },
          ]),
        )}
      </DonneesStructurees>
      <article style={{ maxWidth: 1120, margin: "0 auto", padding: "48px 40px 76px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) 200px", gap: 56, alignItems: "start" }}>
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 22 }}>
          <Link href="/documentation" style={{ width: "fit-content", fontSize: 16, color: c.faint }}>{t.retour}</Link>
          <span style={{ fontFamily: f.mono, fontSize: 14, color: c.accentDeep }}>{article.tag}</span>
          <h1 style={{ margin: 0, maxWidth: "22ch", fontFamily: f.affiche, fontWeight: 500, fontSize: 51, lineHeight: 1.1, letterSpacing: "-0.02em", textWrap: "balance" }}>{article.title}</h1>
          <span style={{ paddingBottom: 20, borderBottom: `1px solid ${c.edge}`, fontSize: 14.5, color: c.faint }}>{formatDate(article.publishedAt)}{article.readingTime ? ` · ${article.readingTime}` : ""}</span>
          {article.lead ? <p style={{ margin: 0, fontFamily: f.titre, fontSize: 24, lineHeight: 1.52, color: c.muted, whiteSpace: "pre-wrap", textWrap: "pretty" }}>{article.lead}</p> : null}
          {article.coverImage ? (
            <div style={{ width: "100%", maxWidth: coverWidth, overflow: "hidden", border: `1px solid ${c.edge}`, borderRadius: 14, background: c.card }}>
              <Image src={article.coverImage} alt={article.title} width={coverWidth * 2} height={Math.round(coverWidth * 1.1)} sizes={`(max-width: 860px) calc(100vw - 40px), ${coverWidth}px`} style={{ display: "block", width: "100%", height: "auto", maxHeight: 680, objectFit: "contain" }} />
            </div>
          ) : null}
          {body.map((block, index) => {
            if (block.kind === "h") return <h2 key={index} id={anchor(block.text)} style={{ scrollMarginTop: 90, margin: "18px 0 0", fontFamily: f.affiche, fontWeight: 500, fontSize: 33, letterSpacing: "-0.01em" }}>{block.text}</h2>;
            if (block.kind === "quote") return <blockquote key={index} style={{ margin: "8px 0", padding: "20px 24px", background: c.blush, border: `1px solid ${c.edge}`, borderRadius: 14, fontFamily: f.titre, fontSize: 23, fontStyle: "italic", lineHeight: 1.45 }}>{block.text}</blockquote>;
            return <p key={index} style={{ margin: 0, fontSize: 19, lineHeight: 1.72, textWrap: "pretty" }}>{block.text}</p>;
          })}
        </div>
        <aside className="r-colle" style={{ position: "sticky", top: 100, display: "flex", flexDirection: "column", gap: 10 }}>
          {headings.length ? <><span style={{ fontSize: 12.5, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.faint }}>{t.dansCeGuide}</span>{headings.map((heading) => <a key={heading} href={`#${anchor(heading)}`} style={{ padding: "5px 0", borderTop: `1px solid ${line(0.18)}`, fontSize: 16, color: c.muted }}>{heading}</a>)}</> : null}
        </aside>
      </article>
    </SiteShell>
  );
}
