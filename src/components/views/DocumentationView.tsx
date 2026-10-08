"use client";

import { useMemo, useState } from "react";
import { HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";
import { useLocale, useTextes } from "@/components/ui/Langue";
import { T_DOCUMENTATION } from "@/lib/textes/documentation";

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
  const t = useTextes(T_DOCUMENTATION);
  const locale = useLocale();
  // `null` vaut « toutes » : un libellé traduit ne peut pas servir de valeur,
  // une catégorie de la base pourrait porter le même nom.
  const [category, setCategory] = useState<string | null>(null);
  const categories = useMemo(
    () => [null, ...Array.from(new Set(articles.map((article) => article.category)))],
    [articles]
  );
  const visible = category === null
    ? articles
    : articles.filter((article) => article.category === category);

  return (
    <>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "68px 40px 42px", display: "grid", gridTemplateColumns: "0.68fr 1.32fr", gap: 40, alignItems: "end" }}>
        <span style={{ fontFamily: f.mono, fontSize: 14, color: c.faint, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t.surtitre}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          <h1 style={{ margin: 0, fontFamily: f.affiche, fontWeight: 500, fontSize: 59, letterSpacing: "-0.025em", lineHeight: 1.06, textWrap: "balance" }}>{t.titre}</h1>
          <p style={{ margin: 0, maxWidth: "56ch", color: c.muted, fontSize: 20, textWrap: "pretty" }}>{t.intro}</p>
        </div>
      </section>

      <section style={{ borderTop: `1px solid ${c.edge}`, borderBottom: `1px solid ${c.edge}`, background: c.sand }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "16px 40px", display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
          <span style={{ marginRight: 6, fontFamily: f.mono, fontSize: 13, color: c.faint, textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.categories}</span>
          {categories.map((item) => (
            <button key={item ?? ""} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} style={{ padding: "6px 12px", background: category === item ? c.ink : c.card, color: category === item ? c.card : c.ink, border: `1px solid ${c.edge}`, borderRadius: 99, cursor: "pointer", fontSize: 15, fontWeight: category === item ? 600 : 400 }}>
              {item ?? t.tous}
            </button>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "46px 40px 76px", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 20 }}>
        {visible.map((article) => (
          <HLink key={article.slug} href={`/documentation/${article.slug}`} style={{ display: "flex", flexDirection: "column", gap: 13, minHeight: 220, padding: 22, background: c.card, color: c.ink, border: `1px solid ${c.edge}`, borderRadius: 14 }} hover={{ transform: "translate(-1px,-1px)", boxShadow: c.ombre, color: c.ink }}>
            {article.coverImage ? (
              // L'image vient de la console, via une URL interne /media/ ; un
              // img évite d'imposer un format fixe aux illustrations de guides.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={article.coverImage} alt="" style={{ width: "100%", maxHeight: 190, objectFit: "cover", border: `1px solid ${c.edge}`, borderRadius: 9 }} />
            ) : null}
            <span style={{ fontFamily: f.mono, fontSize: 13, color: c.accentDeep }}>{article.category}</span>
            <h2 style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 26, lineHeight: 1.2 }}>{article.title}</h2>
            <p style={{ margin: 0, color: c.muted, fontSize: 16.5, textWrap: "pretty" }}>{article.excerpt}</p>
            <span style={{ marginTop: "auto", paddingTop: 10, borderTop: `1px solid ${line(0.16)}`, fontSize: 14, color: c.faint }}>{article.meta}</span>
          </HLink>
        ))}
        {visible.length === 0 ? <p style={{ gridColumn: "1 / -1", margin: 0, padding: "24px 0", color: c.faint }}>{t.aucun}</p> : null}
      </section>
      <p style={{ maxWidth: 1120, margin: "-48px auto 0", padding: "0 40px 40px", fontFamily: f.mono, fontSize: 13.5, color: c.faint }}>
        {t.miseAJour}{lastUpdated ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(lastUpdated)) : t.aVenir}
      </p>
    </>
  );
}
