"use client";

import { useState } from "react";
import { HLink } from "@/components/ui/interactive";
import { ArticleCover } from "@/components/ui/illustrations";
import { useTextes } from "@/components/ui/Langue";
import { T_BLOG } from "@/lib/textes/blog";
import { c, f } from "@/lib/theme";


export type BlogEntry = {
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  meta: string;
  featured: boolean;
};

export function BlogView({ posts: all }: { posts: BlogEntry[] }) {
  const t = useTextes(T_BLOG);
  // `null` pour « tous » : un libellé traduit ne peut pas servir de clé, un
  // article pourrait porter l'étiquette « All ».
  const [tag, setTag] = useState<string | null>(null);

  const tags = [null, ...Array.from(new Set(all.map((p) => p.tag)))];
  const featured = all.find((p) => p.featured) ?? all[0];
  const rest = all.filter((p) => p !== featured);
  const posts = tag === null ? rest : rest.filter((p) => p.tag === tag);

  return (
    <>
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "64px 40px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 14, color: c.faint }}>
          {t.surtitre}
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.affiche,
            fontWeight: 500,
            fontSize: 55,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            maxWidth: "20ch",
          }}
        >
          {t.titre}
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "56ch",
            fontSize: 20,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          {t.intro}
        </p>
        {t.noteLangue ? (
          <p style={{ margin: 0, fontSize: 16, color: c.faint }}>{t.noteLangue}</p>
        ) : null}
        <div
          style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 8 }}
        >
          {tags.map((x) => (
            <button
              key={x ?? ""}
              type="button"
              onClick={() => setTag(x)}
              style={{
                padding: "6px 14px",
                fontSize: 15,
                fontWeight: 500,
                border: `1px solid ${c.edge}`,
                borderRadius: 99,
                cursor: "pointer",
                background: x === tag ? c.blush : "transparent",
                color: c.ink,
              }}
            >
              {x ?? t.tous}
            </button>
          ))}
        </div>
      </section>

      {featured ? (
      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 48px" }}
      >
        <HLink
          href={`/blog/${featured.slug}`}
          style={{
            display: "grid",
            gridTemplateColumns: "1.05fr 1fr",
            gap: 0,
            border: `1px solid ${c.edge}`,
            borderRadius: 18,
            boxShadow: c.ombre,
            overflow: "hidden",
            background: c.card,
            color: c.ink,
          }}
          hover={{ color: c.ink }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              padding: "36px 34px",
              justifyContent: "center",
            }}
          >
            <span style={{ fontFamily: f.mono, fontSize: 13.5, color: c.accentDeep }}>
              {t.aLaUne(featured.tag)}
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: f.affiche,
                fontWeight: 500,
                fontSize: 37,
                lineHeight: 1.2,
                letterSpacing: "-0.015em",
              }}
            >
              {featured.title}
            </h2>
            <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
              {featured.excerpt}
            </p>
            <span style={{ fontSize: 15, color: c.faint }}>
              {featured.meta}
            </span>
          </div>
          <div
            style={{
              minHeight: 280,
              borderLeft: `1px solid ${c.edge}`,
              display: "flex",
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            <ArticleCover seed={featured.slug} />
          </div>
        </HLink>
      </section>
      ) : null}

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0 40px 72px",
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 24,
        }}
      >
        {posts.map((p) => (
          <HLink
            key={p.slug}
            href={`/blog/${p.slug}`}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              padding: 22,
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
            <div
              style={{
                border: `1px solid ${c.edge}`,
                borderRadius: 10,
                overflow: "hidden",
              }}
            >
              <ArticleCover seed={p.slug} />
            </div>
            <span
              style={{ fontFamily: f.mono, fontSize: 13, color: c.accentDeep }}
            >
              {p.tag}
            </span>
            <h3
              style={{
                margin: 0,
                fontFamily: f.titre,
                fontWeight: 500,
                fontSize: 24,
                lineHeight: 1.25,
              }}
            >
              {p.title}
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: 16.5,
                color: c.muted,
                textWrap: "pretty",
              }}
            >
              {p.excerpt}
            </p>
            <span
              style={{ fontSize: 14.5, color: c.faint, marginTop: "auto" }}
            >
              {p.meta}
            </span>
          </HLink>
        ))}
      </section>

      <section style={{ borderTop: `1px solid ${c.edge}`, background: c.sand }}>
        <div
          style={{
            maxWidth: 820,
            margin: "0 auto",
            padding: "56px 40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 28,
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              maxWidth: "44ch",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontFamily: f.affiche,
                fontWeight: 500,
                fontSize: 30,
              }}
            >
              {t.lettreTitre}
            </h2>
            <p style={{ margin: 0, fontSize: 17, color: c.muted }}>
              {t.lettreTexte}
            </p>
          </div>
          <HLink
            href="/contact"
            style={{
              padding: "11px 20px",
              background: c.accentDeep,
              color: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 11,
              boxShadow: c.ombre,
              fontWeight: 600,
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            {t.nousEcrire}
          </HLink>
        </div>
      </section>

    </>
  );
}
