import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { Hatch } from "@/components/ui/Placeholder";
import { c, f, line } from "@/lib/theme";

export const metadata: Metadata = { title: "Produit" };

const BLOCKS = [
  {
    n: "01",
    title: "Une mémoire que vous contrôlez",
    textOrder: 1,
    mediaOrder: 2,
    body: "Au fil des échanges, PinAI note ce qui reste vrai : votre langue, votre métier, vos outils, la longueur de réponse que vous préférez. Il s'en sert sans jamais vous le rappeler.",
    items: [
      "Panneau « Mémoire » : ce qu'il retient, en toutes lettres",
      "Chaque note se corrige ou se supprime",
      "Un interrupteur pour tout couper",
    ],
    media: "aperçu — le panneau Mémoire",
  },
  {
    n: "02",
    title: "Deux vitesses de réponse",
    textOrder: 2,
    mediaOrder: 1,
    body: "Par défaut, la réponse arrive au fil de l'écriture. La réflexion approfondie prend quelques secondes de plus pour reprendre la question dans son ensemble, et montre son raisonnement.",
    items: [
      "Réponse streamée, lisible dès le premier mot",
      "Raisonnement affiché au-dessus de la réponse",
      "Bascule dans la zone de saisie, message par message",
    ],
    media: "aperçu — réflexion approfondie",
  },
  {
    n: "03",
    title: "Images et code",
    textOrder: 1,
    mediaOrder: 2,
    body: "Joignez une capture d'écran, une photo, un schéma : PinAI les lit et en parle. Pour les questions techniques, il répond en blocs de code colorés.",
    items: [
      "Jusqu'à quatre images par message",
      "Coloration syntaxique et copie en un clic",
      "Historique conservé, conversation par conversation",
    ],
    media: "aperçu — une image commentée dans le fil",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Créez un compte",
    body: "Une adresse et un mot de passe. Pas de carte bancaire, et les cinquante premiers messages sont offerts.",
  },
  {
    n: "02",
    title: "Posez votre question",
    body: "En langage courant. Activez la réflexion approfondie quand la demande le mérite, joignez une image si elle aide.",
  },
  {
    n: "03",
    title: "Revenez plus tard",
    body: "C'est là que ça se joue : PinAI a retenu ce qui comptait, vous reprenez la conversation sans réexpliquer votre contexte.",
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
          Une conversation qui vous connaît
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
          Un assistant de conversation ordinaire oublie tout entre deux
          sessions. PinAI retient ce qui reste vrai de vous, et vous laisse
          décider de ce qu&apos;il garde. Voici ce que ça donne concrètement.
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
              Trois étapes, dont une qui se joue la semaine suivante.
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
          Posez-lui une question, ça prend deux minutes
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
