"use client";

import { useState } from "react";
import { HButton, HLink } from "@/components/ui/interactive";
import { c, f, hatch } from "@/lib/theme";


export type BlogEntry = {
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  meta: string;
  featured: boolean;
};

export function BlogView({ posts: all }: { posts: BlogEntry[] }) {
  const [tag, setTag] = useState("Tous");

  const tags = ["Tous", ...Array.from(new Set(all.map((p) => p.tag)))];
  const featured = all.find((p) => p.featured) ?? all[0];
  const rest = all.filter((p) => p !== featured);
  const posts = tag === "Tous" ? rest : rest.filter((p) => p.tag === tag);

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
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          Blog
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 52,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            maxWidth: "20ch",
          }}
        >
          Notes sur l&apos;organisation des idées
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "56ch",
            fontSize: 18,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          Ce qu&apos;on apprend en construisant PinAI : méthode, choix
          techniques, retours d&apos;utilisateurs.
        </p>
        <div
          style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 8 }}
        >
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(t)}
              style={{
                padding: "6px 14px",
                fontSize: 13.5,
                fontWeight: 500,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 99,
                cursor: "pointer",
                background: t === tag ? c.blush : "transparent",
                color: c.ink,
              }}
            >
              {t}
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
            border: `2px solid ${c.ink}`,
            borderRadius: 18,
            boxShadow: `5px 5px 0 ${c.ink}`,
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
            <span style={{ fontFamily: f.mono, fontSize: 12, color: c.accent }}>
              À la une · {featured.tag}
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 34,
                lineHeight: 1.2,
                letterSpacing: "-0.015em",
              }}
            >
              {featured.title}
            </h2>
            <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
              {featured.excerpt}
            </p>
            <span style={{ fontSize: 13.5, color: c.faint }}>
              {featured.meta}
            </span>
          </div>
          <div
            style={{
              minHeight: 280,
              background: hatch(10),
              borderLeft: `2px solid ${c.ink}`,
              display: "flex",
              alignItems: "flex-end",
              padding: 14,
            }}
          >
            <span
              style={{
                fontFamily: f.mono,
                fontSize: 11,
                padding: "4px 9px",
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 6,
              }}
            >
              illustration — article à la une
            </span>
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
              border: `2px solid ${c.ink}`,
              borderRadius: 14,
              color: c.ink,
            }}
            hover={{
              boxShadow: `4px 4px 0 ${c.ink}`,
              transform: "translate(-1px,-1px)",
              color: c.ink,
            }}
          >
            <div
              style={{
                height: 130,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 10,
                background: hatch(9),
              }}
            />
            <span
              style={{ fontFamily: f.mono, fontSize: 11.5, color: c.accent }}
            >
              {p.tag}
            </span>
            <h3
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 22,
                lineHeight: 1.25,
              }}
            >
              {p.title}
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: 14.5,
                color: c.muted,
                textWrap: "pretty",
              }}
            >
              {p.excerpt}
            </p>
            <span
              style={{ fontSize: 13, color: c.faint, marginTop: "auto" }}
            >
              {p.meta}
            </span>
          </HLink>
        ))}
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}>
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
              maxWidth: "38ch",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 28,
              }}
            >
              Une note par mois, pas plus
            </h2>
            <p style={{ margin: 0, fontSize: 15, color: c.muted }}>
              Les nouveautés produit et un article de fond. Désinscription en un
              clic.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <input
              type="email"
              placeholder="vous@exemple.ch"
              style={{
                padding: "11px 14px",
                minWidth: 230,
                background: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 11,
                fontSize: 15,
                color: c.ink,
                outline: "none",
              }}
            />
            <HButton
              style={{
                padding: "11px 20px",
                background: c.accent,
                color: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 11,
                boxShadow: `3px 3px 0 ${c.ink}`,
                fontWeight: 600,
                cursor: "pointer",
              }}
              hover={{ background: c.accentHover }}
            >
              S&apos;abonner
            </HButton>
          </div>
        </div>
      </section>
    </>
  );
}
