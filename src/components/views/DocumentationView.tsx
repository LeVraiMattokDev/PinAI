"use client";

import { useMemo, useState } from "react";
import { HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

type Article = {
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  meta: string;
  coverImage: string | null;
};

/** Index du centre d'aide : les catégories viennent simplement des articles publiés. */
export function DocumentationView({
  articles,
  lastUpdated,
}: {
  articles: Article[];
  lastUpdated: string | null;
}) {
  const [category, setCategory] = useState("Tous");
  const categories = useMemo(
    () => ["Tous", ...Array.from(new Set(articles.map((article) => article.category)))],
    [articles]
  );
  const visible = category === "Tous"
    ? articles
    : articles.filter((article) => article.category === category);

  return (
    <>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "68px 40px 42px", display: "grid", gridTemplateColumns: "0.68fr 1.32fr", gap: 40, alignItems: "end" }}>
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint, letterSpacing: "0.08em", textTransform: "uppercase" }}>Centre d’aide</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          <h1 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 56, letterSpacing: "-0.025em", lineHeight: 1.06, textWrap: "balance" }}>Documentation PinAI</h1>
          <p style={{ margin: 0, maxWidth: "56ch", color: c.muted, fontSize: 18, textWrap: "pretty" }}>Des guides courts et concrets pour utiliser l&apos;application, votre mémoire et les assistants au quotidien.</p>
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, borderBottom: `2px solid ${c.ink}`, background: c.sand }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "16px 40px", display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
          <span style={{ marginRight: 6, fontFamily: f.mono, fontSize: 11.5, color: c.faint, textTransform: "uppercase", letterSpacing: "0.08em" }}>Catégories</span>
          {categories.map((item) => (
            <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} style={{ padding: "6px 12px", background: category === item ? c.ink : c.card, color: category === item ? c.card : c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 99, cursor: "pointer", fontSize: 13.5, fontWeight: category === item ? 600 : 400 }}>
              {item}
            </button>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "46px 40px 76px", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 20 }}>
        {visible.map((article) => (
          <HLink key={article.slug} href={`/documentation/${article.slug}`} style={{ display: "flex", flexDirection: "column", gap: 13, minHeight: 220, padding: 22, background: c.card, color: c.ink, border: `2px solid ${c.ink}`, borderRadius: 14 }} hover={{ transform: "translate(-1px,-1px)", boxShadow: `4px 4px 0 ${c.ink}`, color: c.ink }}>
            {article.coverImage ? (
              // L'image vient de la console, via une URL interne /media/ ; un
              // img évite d'imposer un format fixe aux illustrations de guides.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={article.coverImage} alt="" style={{ width: "100%", maxHeight: 190, objectFit: "cover", border: `1.5px solid ${c.ink}`, borderRadius: 9 }} />
            ) : null}
            <span style={{ fontFamily: f.mono, fontSize: 11.5, color: c.accentDeep }}>{article.category}</span>
            <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 24, lineHeight: 1.2 }}>{article.title}</h2>
            <p style={{ margin: 0, color: c.muted, fontSize: 14.5, textWrap: "pretty" }}>{article.excerpt}</p>
            <span style={{ marginTop: "auto", paddingTop: 10, borderTop: `1.5px solid ${line(0.16)}`, fontSize: 12.5, color: c.faint }}>{article.meta}</span>
          </HLink>
        ))}
        {visible.length === 0 ? <p style={{ gridColumn: "1 / -1", margin: 0, padding: "24px 0", color: c.faint }}>Aucun guide publié dans cette catégorie pour le moment.</p> : null}
      </section>
      <p style={{ maxWidth: 1120, margin: "-48px auto 0", padding: "0 40px 40px", fontFamily: f.mono, fontSize: 12, color: c.faint }}>
        Dernière mise à jour : {lastUpdated ? new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric" }).format(new Date(lastUpdated)) : "à venir"}
      </p>
    </>
  );
}
