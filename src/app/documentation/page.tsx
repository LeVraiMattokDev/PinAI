import type { Metadata } from "next";
import Image from "next/image";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { getDocWithMeta } from "@/lib/cms/content";
import { metaPage } from "@/lib/metadonnees";
import { c, f, line } from "@/lib/theme";

export const dynamic = "force-dynamic";

export const metadata: Metadata = metaPage(
  "Documentation",
  "Un guide simple pour démarrer avec PinAI, ses conversations, ses assistants et sa mémoire persistante.",
  "/documentation",
);

type Documentation = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: {
    eyebrow: string;
    title: string;
    body: string;
    image?: string;
    imageSize?: "compact" | "normal" | "wide";
    imageAlt?: string;
  }[];
  closingTitle: string;
  closingBody: string;
  closingCta: string;
};

const dateFormat = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const widths = { compact: 560, normal: 820, wide: 1060 } as const;

export default async function DocumentationPage() {
  const { data, updatedAt } = await getDocWithMeta<Documentation>("documentation");

  return (
    <SiteShell active="documentation">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "76px 40px 56px",
          display: "grid",
          gridTemplateColumns: "0.7fr 1.3fr",
          gap: 44,
          alignItems: "end",
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          {data.eyebrow}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h1 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 58, lineHeight: 1.05, letterSpacing: "-0.025em", textWrap: "balance" }}>
            {data.title}
          </h1>
          <p style={{ margin: 0, maxWidth: "60ch", color: c.muted, fontSize: 18, textWrap: "pretty" }}>
            {data.intro}
          </p>
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, borderBottom: `2px solid ${c.ink}`, background: c.sand }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "16px 40px", display: "flex", justifyContent: "space-between", gap: 16, fontSize: 13.5, color: c.muted }}>
          <span>Guide de prise en main</span>
          <span>{data.sections.length} sections</span>
        </div>
      </section>

      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "22px 40px 78px", display: "flex", flexDirection: "column" }}>
        {data.sections.map((section, index) => {
          const size = widths[section.imageSize ?? "normal"];
          return (
            <article
              key={`${section.title}-${index}`}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(150px, 0.32fr) minmax(0, 1fr)",
                gap: 36,
                padding: "52px 0",
                borderBottom: `1.5px solid ${line(0.2)}`,
              }}
            >
              <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                {section.eyebrow}
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
                <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 38, lineHeight: 1.14, letterSpacing: "-0.015em" }}>
                  {section.title}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 14, color: c.muted, fontSize: 16.5, maxWidth: "62ch" }}>
                  {section.body.split(/\n\s*\n/).filter(Boolean).map((paragraph, paragraphIndex) => (
                    <p key={paragraphIndex} style={{ margin: 0, textWrap: "pretty" }}>{paragraph}</p>
                  ))}
                </div>
                {section.image ? (
                  <div style={{ width: "100%", maxWidth: size, marginTop: 8, border: `2px solid ${c.ink}`, borderRadius: 14, overflow: "hidden", background: c.card, boxShadow: `4px 4px 0 ${c.ink}` }}>
                    <Image
                      src={section.image}
                      alt={section.imageAlt?.trim() || section.title}
                      width={size * 2}
                      height={Math.round(size * 1.15)}
                      sizes={`(max-width: 860px) calc(100vw - 40px), ${size}px`}
                      style={{ display: "block", width: "100%", height: "auto", maxHeight: 620, objectFit: "contain" }}
                    />
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "74px 40px 30px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 15 }}>
          <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 43, letterSpacing: "-0.018em" }}>{data.closingTitle}</h2>
          <p style={{ margin: 0, maxWidth: "54ch", color: c.muted }}>{data.closingBody}</p>
          <HLink href="/chat" style={{ marginTop: 7, padding: "12px 21px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 10, boxShadow: `3px 3px 0 ${c.ink}`, fontWeight: 600 }} hover={{ background: c.accentHover, color: c.card }}>
            {data.closingCta}
          </HLink>
          <span style={{ marginTop: 34, fontSize: 12.5, color: c.faint, fontFamily: f.mono }}>
            Dernière mise à jour : {dateFormat.format(updatedAt ?? new Date("2026-09-07T00:00:00+02:00"))}
          </span>
        </div>
      </section>
    </SiteShell>
  );
}
