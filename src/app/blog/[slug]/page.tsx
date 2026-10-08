import type { Metadata } from "next";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
import { article, filDAriane, jsonLd } from "@/lib/donnees-structurees";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { ArticleCover } from "@/components/ui/illustrations";
import { CopyLink } from "@/components/chat/CopyLink";
import {
  postBySlug,
  publishedPosts,
  readBody,
  toDate,
} from "@/lib/blog";
import { IMAGE_APERCU, OG_COMMUN, titreComplet, titreDePage } from "@/lib/metadonnees";
import { FUSEAU } from "@/lib/dates";
import { langue } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { T_BLOG } from "@/lib/textes/blog";
import { c, f, line } from "@/lib/theme";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const post = await postBySlug((await params).slug);
  if (!post) return { title: T_BLOG[await langue()].introuvable };
  return {
    title: titreDePage(post.title),
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    // `article` plutôt que `website` : les aperçus y ajoutent la date et la
    // signature, qu'une page ordinaire n'a pas.
    openGraph: {
      ...OG_COMMUN,
      type: "article",
      title: titreComplet(post.title),
      description: post.excerpt,
      url: `/blog/${post.slug}`,
      publishedTime: toDate(post.publishedAt)?.toISOString(),
      // `postBySlug` est mis en cache côté Next : après sérialisation,
      // `updatedAt` revient comme chaîne et non plus comme Date.
      modifiedTime: toDate(post.updatedAt)?.toISOString(),
      authors: [post.author],
      tags: [post.tag],
      images: [IMAGE_APERCU],
    },
  };
}

export default async function ArticlePage({ params }: Params) {
  const post = await postBySlug((await params).slug);
  if (!post) notFound();
  const lng = await langue();
  const t = T_BLOG[lng];
  // formatDate() de lib/blog écrit en français : l'article l'est, pas son habillage.
  const jour = new Intl.DateTimeFormat(localeIntl(lng), { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" });
  const formatDate = (d: Parameters<typeof toDate>[0]) => {
    const date = toDate(d);
    return date ? jour.format(date) : t.brouillon;
  };

  const body = readBody(post.body);

  /** Ancre stable dérivée du titre, pour que le sommaire pointe vraiment. */
  const anchor = (text: string) =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);

  const headings = body.filter((b) => b.kind === "h").map((b) => b.text);
  const next = (await publishedPosts())
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);

  return (
    <SiteShell active="blog">
      <DonneesStructurees>
        {jsonLd(
          article({
            type: "BlogPosting",
            titre: post.title,
            description: post.excerpt,
            chemin: `/blog/${post.slug}`,
            publieLe: toDate(post.publishedAt)?.toISOString() ?? null,
            modifieLe: toDate(post.updatedAt)?.toISOString() ?? null,
          }),
        )}
      </DonneesStructurees>
      <DonneesStructurees>
        {jsonLd(
          filDAriane([
            { nom: t.accueil, chemin: "/" },
            { nom: "Blog", chemin: "/blog" },
            { nom: post.title, chemin: `/blog/${post.slug}` },
          ]),
        )}
      </DonneesStructurees>
      <article
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "48px 40px 24px",
          display: "grid",
          gridTemplateColumns: "1fr 200px",
          gap: 56,
          alignItems: "start",
        }}
      >
        <div
          style={{
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <Link
            href="/blog"
            style={{ fontSize: 16, color: c.faint, width: "fit-content" }}
          >
            {t.tousLesArticles}
          </Link>
          <span style={{ fontFamily: f.mono, fontSize: 14, color: c.accentDeep }}>
            {post.tag}
          </span>
          <h1
            style={{
              margin: 0,
              fontFamily: f.affiche,
              fontWeight: 500,
              fontSize: 49,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              maxWidth: "22ch",
              textWrap: "balance",
            }}
          >
            {post.title}
          </h1>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              paddingBottom: 22,
              borderBottom: `1px solid ${c.edge}`,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.clay,
                border: `1px solid ${c.edge}`,
                borderRadius: "50%",
                fontSize: 14.5,
                fontWeight: 600,
              }}
            >
              {post.author.slice(0, 2).toUpperCase()}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                lineHeight: 1.3,
              }}
            >
              <span style={{ fontSize: 16.5, fontWeight: 500 }}>
                {post.author}
              </span>
              <span style={{ fontSize: 14.5, color: c.faint }}>
                {formatDate(post.publishedAt)}
                {post.readingTime ? ` · ${post.readingTime}` : ""}
              </span>
            </div>
          </div>

          <div
            style={{
              border: `1px solid ${c.edge}`,
              borderRadius: 16,
              overflow: "hidden",
            }}
          >
            <ArticleCover seed={post.slug} ariaLabel={post.title} />
          </div>

          {t.noteArticle ? (
            <p style={{ margin: 0, fontSize: 16, color: c.faint }}>{t.noteArticle}</p>
          ) : null}

          {post.lead ? (
            <p
              style={{
                margin: 0,
                fontFamily: f.titre,
                fontSize: 24,
                lineHeight: 1.5,
                color: c.muted,
                textWrap: "pretty",
              }}
            >
              {post.lead}
            </p>
          ) : null}

          {body.map((block, i) => {
            if (block.kind === "h") {
              return (
                <h2
                  key={i}
                  id={anchor(block.text)}
                  style={{
                    scrollMarginTop: 90,
                    margin: "18px 0 0",
                    fontFamily: f.affiche,
                    fontWeight: 500,
                    fontSize: 31,
                    letterSpacing: "-0.01em",
                  }}
                >
                  {block.text}
                </h2>
              );
            }
            if (block.kind === "quote") {
              return (
                <blockquote
                  key={i}
                  style={{
                    margin: "10px 0",
                    padding: "20px 24px",
                    background: c.blush,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 14,
                    fontFamily: f.titre,
                    fontSize: 23,
                    lineHeight: 1.45,
                    fontStyle: "italic",
                  }}
                >
                  {block.text}
                </blockquote>
              );
            }
            return (
              <p
                key={i}
                style={{
                  margin: 0,
                  fontSize: 19,
                  lineHeight: 1.72,
                  textWrap: "pretty",
                }}
              >
                {block.text}
              </p>
            );
          })}

          <div
            style={{
              display: "flex",
              gap: 10,
              paddingTop: 26,
              marginTop: 14,
              borderTop: `1px solid ${line(0.25)}`,
            }}
          >
            <span style={{ fontSize: 16, color: c.faint, marginRight: "auto" }}>
              {t.partager}
            </span>
            <CopyLink />
          </div>
        </div>

        <aside
          className="r-colle"
          style={{
            position: "sticky",
            top: 100,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {headings.length > 0 ? (
            <>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: c.faint,
                }}
              >
                {t.sommaire}
              </span>
              {headings.map((t) => (
                <a
                  key={t}
                  href={`#${anchor(t)}`}
                  style={{
                    fontSize: 16,
                    color: c.muted,
                    padding: "5px 0",
                    borderTop: `1px solid ${line(0.18)}`,
                  }}
                >
                  {t}
                </a>
              ))}
            </>
          ) : null}
        </aside>
      </article>

      {next.length > 0 ? (
        <section
          style={{
            borderTop: `1px solid ${c.edge}`,
            background: c.sand,
            marginTop: 56,
          }}
        >
          <div
            style={{
              maxWidth: 1120,
              margin: "0 auto",
              padding: "56px 40px",
              display: "flex",
              flexDirection: "column",
              gap: 22,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontFamily: f.affiche,
                fontWeight: 500,
                fontSize: 33,
              }}
            >
              {t.aLireEnsuite}
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.min(next.length, 3)},1fr)`,
                gap: 22,
              }}
            >
              {next.map((n) => (
                <HLink
                  key={n.slug}
                  href={`/blog/${n.slug}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: 20,
                    background: c.card,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 14,
                    color: c.ink,
                  }}
                  hover={{
                    boxShadow: c.ombre,
                    transform: "translate(-1px,-1px)",
                    color: c.ink,
                  }}
                >
                  <span
                    style={{
                      fontFamily: f.mono,
                      fontSize: 13,
                      color: c.accentDeep,
                    }}
                  >
                    {n.tag}
                  </span>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: f.titre,
                      fontWeight: 500,
                      fontSize: 22,
                      lineHeight: 1.3,
                    }}
                  >
                    {n.title}
                  </h3>
                  <span style={{ fontSize: 14.5, color: c.faint }}>
                    {formatDate(n.publishedAt)}
                  </span>
                </HLink>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </SiteShell>
  );
}
