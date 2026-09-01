import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { Hatch } from "@/components/ui/Placeholder";
import { c, f, line } from "@/lib/theme";

export const metadata: Metadata = { title: "Mises à jour" };

const KINDS: Record<string, { bg: string; fg: string }> = {
  NOUVEAU: { bg: c.accent, fg: c.card },
  AMÉLIORÉ: { bg: c.blush, fg: c.ink },
  CORRIGÉ: { bg: c.clay, fg: c.ink },
};

type Release = {
  version: string;
  date: string;
  title: string;
  intro: string;
  media: string | null;
  items: [keyof typeof KINDS | string, string][];
};

const RELEASES: Release[] = [
  {
    version: "v2.4.1",
    date: "26 août 2026",
    title: "Quota en pourcentage",
    intro:
      "Le compteur de messages a été remplacé par un pourcentage d'usage mensuel, plus lisible d'un coup d'œil dans la barre latérale.",
    media: "aperçu — barre de quota dans la sidebar",
    items: [
      [
        "AMÉLIORÉ",
        "Le quota s'affiche désormais en % et non plus en nombre de messages.",
      ],
      [
        "AMÉLIORÉ",
        "Alerte à 80 % et à 95 %, désactivable dans les paramètres.",
      ],
      [
        "CORRIGÉ",
        "Le quota ne se remettait pas à zéro pour les abonnements annuels souscrits un 31.",
      ],
    ],
  },
  {
    version: "v2.4.0",
    date: "12 août 2026",
    title: "Réflexion approfondie",
    intro:
      "Un second mode de réponse qui relit l'ensemble du tableau avant de répondre. Plus lent de quelques secondes, nettement plus précis sur les tableaux de plus de 200 pins.",
    media: "aperçu — bascule dans la zone de saisie",
    items: [
      ["NOUVEAU", "Bascule « réflexion approfondie » dans la zone de saisie."],
      ["NOUVEAU", "Le raisonnement est affiché au-dessus de la réponse, repliable."],
      [
        "AMÉLIORÉ",
        "Les sources citées renvoient maintenant directement au pin concerné.",
      ],
    ],
  },
  {
    version: "v2.3.2",
    date: "29 juillet 2026",
    title: "Blocs de code et exports",
    intro:
      "Les réponses techniques sont désormais formatées avec coloration syntaxique, et les tableaux peuvent sortir en CSV comme en Markdown.",
    media: null,
    items: [
      ["NOUVEAU", "Export CSV et Markdown depuis le menu d'un tableau."],
      [
        "AMÉLIORÉ",
        "Coloration syntaxique pour JavaScript, Python, JSON et SQL.",
      ],
      ["CORRIGÉ", "Le bouton copier renvoyait parfois le bloc précédent."],
    ],
  },
  {
    version: "v2.3.0",
    date: "8 juillet 2026",
    title: "Images dans le fil",
    intro:
      "Vous pouvez joindre une capture ou une image à un message, et PinAI la lit au même titre qu'un pin.",
    media: null,
    items: [
      [
        "NOUVEAU",
        "Upload d'images par glisser-déposer ou par le bouton dédié.",
      ],
      ["AMÉLIORÉ", "Les images générées s'affichent en pleine largeur dans le fil."],
      ["CORRIGÉ", "Les fichiers HEIC étaient refusés sans message d'erreur."],
    ],
  },
];

export default function ChangelogPage() {
  const index = RELEASES.map(
    (r) => `${r.version} · ${r.date.slice(0, r.date.lastIndexOf(" "))}`
  );

  return (
    <SiteShell active="changelog">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "64px 40px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          Mises à jour
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 52,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          Ce qui a changé
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "54ch",
            fontSize: 18,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          Une livraison toutes les deux semaines environ. Les corrections
          mineures ne sont pas listées.
        </p>
      </section>

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0 40px 80px",
          display: "grid",
          gridTemplateColumns: "170px 1fr",
          gap: 40,
          alignItems: "start",
        }}
      >
        <div
          style={{
            position: "sticky",
            top: 100,
            display: "flex",
            flexDirection: "column",
            gap: 9,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: c.faint,
            }}
          >
            Versions
          </span>
          {index.map((i) => (
            <a
              key={i}
              href="#"
              style={{
                fontFamily: f.mono,
                fontSize: 13,
                color: c.muted,
                padding: "4px 0",
                borderTop: `1.5px solid ${line(0.18)}`,
              }}
            >
              {i}
            </a>
          ))}
          <a
            href="#"
            style={{
              marginTop: 10,
              padding: "7px 12px",
              fontSize: 13,
              textAlign: "center",
              background: c.card,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 9,
            }}
          >
            Flux RSS
          </a>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 34,
            minWidth: 0,
          }}
        >
          {RELEASES.map((r) => (
            <div
              key={r.version}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: "28px 30px",
                background: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 15,
                    fontWeight: 500,
                    padding: "4px 11px",
                    background: c.blush,
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 8,
                  }}
                >
                  {r.version}
                </span>
                <span style={{ fontSize: 14, color: c.faint }}>{r.date}</span>
              </div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: f.serif,
                  fontWeight: 500,
                  fontSize: 28,
                  lineHeight: 1.2,
                }}
              >
                {r.title}
              </h2>
              <p
                style={{
                  margin: 0,
                  color: c.muted,
                  maxWidth: "62ch",
                  textWrap: "pretty",
                }}
              >
                {r.intro}
              </p>
              {r.media ? (
                <Hatch label={r.media} height={220} border={1.5} radius={12} />
              ) : null}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  paddingTop: 6,
                  borderTop: `1.5px solid ${line(0.2)}`,
                }}
              >
                {r.items.map(([kind, text]) => (
                  <div
                    key={text}
                    style={{
                      display: "flex",
                      gap: 11,
                      alignItems: "flex-start",
                      fontSize: 15,
                    }}
                  >
                    <span
                      style={{
                        flex: "none",
                        marginTop: 3,
                        fontFamily: f.mono,
                        fontSize: 10.5,
                        fontWeight: 600,
                        padding: "2px 8px",
                        border: `1.5px solid ${c.ink}`,
                        borderRadius: 99,
                        background: KINDS[kind].bg,
                        color: KINDS[kind].fg,
                      }}
                    >
                      {kind}
                    </span>
                    <span style={{ textWrap: "pretty" }}>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
