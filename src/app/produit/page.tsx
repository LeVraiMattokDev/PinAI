import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import {
  MemoryIllustration,
  VisionIllustration,
} from "@/components/ui/illustrations";

/** Une illustration par bloc, dans l'ordre de la page. */
const BLOCK_ART = [
  MemoryIllustration,
  VisionIllustration,
];
import { getDoc } from "@/lib/cms/content";
import { c, f, line } from "@/lib/theme";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Produit",
  "Une mémoire qui tient d'une conversation à l'autre, la lecture de vos documents, et des assistants au choix. Ce que PinAI sait faire, en détail.",
  "/produit",
);

export const dynamic = "force-dynamic";

type Produit = {
  eyebrow: string;
  title: string;
  intro: string;
  blocks: { n: string; title: string; body: string; items: string[]; media: string }[];
  stepsTitle: string;
  stepsIntro: string;
  steps: { n: string; title: string; body: string }[];
  closingTitle: string;
  closingPrimary: string;
  closingSecondary: string;
};

export default async function ProduitPage() {
  const d = await getDoc<Produit>("produit");

  return (
    <SiteShell active="produit">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "68px 40px 44px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          {d.eyebrow}
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 56,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            maxWidth: "18ch",
            textWrap: "balance",
          }}
        >
          {d.title}
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "58ch",
            fontSize: 18.5,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          {d.intro}
        </p>
      </section>

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0 40px 40px",
          display: "flex",
          flexDirection: "column",
          gap: 64,
        }}
      >
        {d.blocks.map((b, bi) => (
          <div
            key={bi}
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 44,
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                order: bi % 2 === 0 ? 1 : 2,
              }}
            >
              <span
                style={{ fontFamily: f.mono, fontSize: 12.5, color: c.accentDeep }}
              >
                {b.n}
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
                {b.title}
              </h2>
              <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
                {b.body}
              </p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  paddingTop: 8,
                }}
              >
                {b.items.map((it) => (
                  <div key={it} style={{ display: "flex", gap: 10, fontSize: 15 }}>
                    <span style={{ color: c.accentDeep }}>–</span>
                    <span>{it}</span>
                  </div>
                ))}
              </div>
            </div>
            {(() => {
              const Art = BLOCK_ART[bi % BLOCK_ART.length];
              return (
                <div
                  style={{
                    order: bi % 2 === 0 ? 2 : 1,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    boxShadow: `5px 5px 0 ${c.ink}`,
                    background: c.sand,
                    padding: 16,
                  }}
                >
                  <Art ariaLabel={b.media} />
                </div>
              );
            })()}
          </div>
        ))}
      </section>

      <section
        style={{
          borderTop: `2px solid ${c.ink}`,
          borderBottom: `2px solid ${c.ink}`,
          background: c.sand,
          marginTop: 40,
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "72px 40px",
            display: "grid",
            gridTemplateColumns: "340px 1fr",
            gap: 56,
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 38,
                letterSpacing: "-0.015em",
                lineHeight: 1.15,
              }}
            >
              {d.stepsTitle}
            </h2>
            <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
              {d.stepsIntro}
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {d.steps.map((s, si) => (
              <div
                key={si}
                style={{
                  display: "flex",
                  gap: 22,
                  padding: "24px 0",
                  borderTop: `1.5px solid ${line(0.25)}`,
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 13,
                    color: c.accentDeep,
                    paddingTop: 5,
                    flex: "none",
                  }}
                >
                  {s.n}
                </span>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: f.serif,
                      fontWeight: 500,
                      fontSize: 24,
                    }}
                  >
                    {s.title}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      color: c.muted,
                      maxWidth: "56ch",
                      textWrap: "pretty",
                    }}
                  >
                    {s.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "76px 40px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          textAlign: "center",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 40,
            letterSpacing: "-0.015em",
            maxWidth: "20ch",
            textWrap: "balance",
          }}
        >
          {d.closingTitle}
        </h2>
        <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
          <HLink
            href="/chat"
            style={{
              padding: "13px 24px",
              background: c.accentDeep,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              boxShadow: `4px 4px 0 ${c.ink}`,
              fontWeight: 600,
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            {d.closingPrimary}
          </HLink>
          <HLink
            href="/tarifs"
            style={{
              padding: "13px 24px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              fontWeight: 600,
            }}
            hover={{ background: c.blush }}
          >
            {d.closingSecondary}
          </HLink>
        </div>
      </section>
    </SiteShell>
  );
}
