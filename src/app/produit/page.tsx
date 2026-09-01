import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { Hatch } from "@/components/ui/Placeholder";
import { c, f, line } from "@/lib/theme";

export const metadata: Metadata = { title: "Produit" };

const BLOCKS = [
  {
    n: "01",
    title: "Regroupement par thème",
    textOrder: 1,
    mediaOrder: 2,
    body: "PinAI parcourt un tableau et propose un découpage en trois à cinq groupes, avec un titre pour chacun. Rien n'est appliqué avant votre validation.",
    items: [
      "Prévisualisation avant application",
      "Renommage et fusion des groupes",
      "Historique des découpages précédents",
    ],
    media: "aperçu — regroupement d'un tableau de 40 pins",
  },
  {
    n: "02",
    title: "Réponses ancrées dans vos pins",
    textOrder: 2,
    mediaOrder: 1,
    body: "Chaque réponse cite les pins sur lesquels elle s'appuie. Le mode réflexion approfondie prend quelques secondes de plus pour relire l'ensemble du tableau avant de répondre.",
    items: [
      "Sources citées sous chaque réponse",
      "Deux vitesses : rapide ou approfondie",
      "Images uploadées lues dans le fil",
    ],
    media: "aperçu — réponse avec sources citées",
  },
  {
    n: "03",
    title: "Code, exports, API",
    textOrder: 1,
    mediaOrder: 2,
    body: "Pour les usages plus techniques, PinAI répond avec des blocs de code prêts à copier et laisse sortir vos données quand vous le souhaitez.",
    items: [
      "Coloration syntaxique et copie en un clic",
      "Exports CSV et Markdown",
      "API REST sur le forfait Studio",
    ],
    media: "aperçu — bloc de code et export",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Connectez un tableau",
    body: "Un lien suffit. PinAI n'indexe que les tableaux que vous ajoutez, et vous pouvez les retirer à tout moment.",
  },
  {
    n: "02",
    title: "Posez votre question",
    body: "En langage courant. Le mode réflexion approfondie prend quelques secondes de plus quand la demande le mérite.",
  },
  {
    n: "03",
    title: "Appliquez ou exportez",
    body: "Chaque proposition est prévisualisée avant d'être appliquée au tableau, ou exportée si vous préférez travailler ailleurs.",
  },
];

export default function ProduitPage() {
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
          Produit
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
          Une conversation qui connaît vos tableaux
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
          PinAI travaille sur les pins que vous lui confiez : il les lit, les
          regroupe, les résume et vous rend la main à chaque étape. Voici ce que
          ça donne concrètement.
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
        {BLOCKS.map((b) => (
          <div
            key={b.n}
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
                order: b.textOrder,
              }}
            >
              <span
                style={{ fontFamily: f.mono, fontSize: 12.5, color: c.accent }}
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
                    <span style={{ color: c.accent }}>—</span>
                    <span>{it}</span>
                  </div>
                ))}
              </div>
            </div>
            <Hatch
              label={b.media}
              height={300}
              shadow={`5px 5px 0 ${c.ink}`}
              style={{ order: b.mediaOrder }}
            />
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
              Comment ça marche
            </h2>
            <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
              Trois étapes, une dizaine de minutes pour le premier tableau.
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {STEPS.map((s) => (
              <div
                key={s.n}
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
                    color: c.accent,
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
          Essayez sur un tableau, ça prend dix minutes
        </h2>
        <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
          <HLink
            href="/chat"
            style={{
              padding: "13px 24px",
              background: c.accent,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              boxShadow: `4px 4px 0 ${c.ink}`,
              fontWeight: 600,
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            Ouvrir l&apos;app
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
            Voir les tarifs
          </HLink>
        </div>
      </section>
    </SiteShell>
  );
}
