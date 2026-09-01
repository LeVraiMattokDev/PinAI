import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { Hatch } from "@/components/ui/Placeholder";
import { c, f } from "@/lib/theme";

const FEATURES = [
  {
    n: "01",
    title: "Regroupement par thème",
    body: "PinAI parcourt un tableau et propose un découpage en trois à cinq groupes. Vous validez, renommez ou refusez.",
  },
  {
    n: "02",
    title: "Réponses dans le contexte",
    body: "Posez une question sur un tableau : PinAI répond à partir de vos pins, pas d'un modèle généraliste sans mémoire.",
  },
  {
    n: "03",
    title: "Code et exports",
    body: "Blocs de code prêts à copier pour l'API, exports CSV et Markdown pour sortir vos tableaux de l'outil.",
  },
];

export default function LandingPage() {
  return (
    <SiteShell active="">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "72px 40px 56px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 22,
        }}
      >
        <span
          style={{
            padding: "6px 14px",
            fontSize: 12.5,
            fontWeight: 500,
            background: c.blush,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 99,
          }}
        >
          Assistant IA pour vos tableaux et vos pins
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 64,
            lineHeight: 1.08,
            letterSpacing: "-0.02em",
            maxWidth: "16ch",
            textWrap: "balance",
          }}
        >
          Vos idées enregistrées, enfin exploitables
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "56ch",
            fontSize: 19,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          PinAI lit vos tableaux, regroupe vos pins par thème et répond à vos
          questions dans une conversation. Vous gardez la main : rien n&apos;est
          déplacé sans votre accord.
        </p>
        <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
          <HLink
            href="/connexion?mode=signup"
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
            Commencer gratuitement
          </HLink>
          <HLink
            href="#produit"
            style={{
              padding: "13px 24px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              fontWeight: 600,
            }}
            hover={{ background: c.blush }}
          >
            Voir une démo
          </HLink>
        </div>
        <span style={{ fontSize: 13, color: c.faint, fontFamily: f.mono }}>
          Sans carte bancaire · 50 messages offerts
        </span>
      </section>

      <section
        id="produit"
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 84px" }}
      >
        <Hatch
          label="capture — interface de chat PinAI"
          height={440}
          step={11}
          radius={18}
          shadow={`6px 6px 0 ${c.ink}`}
          style={{ padding: 16 }}
        />
      </section>

      <section
        style={{
          borderTop: `2px solid ${c.ink}`,
          borderBottom: `2px solid ${c.ink}`,
          background: c.sand,
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "72px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 40,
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
            }}
          >
            Trois choses que PinAI fait bien
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3,1fr)",
              gap: 22,
            }}
          >
            {FEATURES.map((feat) => (
              <div
                key={feat.n}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  padding: "26px 24px",
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 14,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: c.blush,
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 10,
                    fontFamily: f.serif,
                    fontSize: 18,
                  }}
                >
                  {feat.n}
                </div>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: f.serif,
                    fontWeight: 500,
                    fontSize: 23,
                    lineHeight: 1.25,
                  }}
                >
                  {feat.title}
                </h3>
                <p
                  style={{
                    margin: 0,
                    color: c.muted,
                    fontSize: 15.5,
                    textWrap: "pretty",
                  }}
                >
                  {feat.body}
                </p>
              </div>
            ))}
          </div>
          <Link
            href="/produit"
            style={{
              alignSelf: "flex-start",
              fontWeight: 600,
              borderBottom: `2px solid ${c.accent}`,
              paddingBottom: 2,
            }}
          >
            Voir le produit en détail →
          </Link>
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}` }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "84px 40px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
            textAlign: "center",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 44,
              letterSpacing: "-0.015em",
              maxWidth: "18ch",
              textWrap: "balance",
            }}
          >
            Reprenez la main sur vos tableaux
          </h2>
          <p style={{ margin: 0, color: c.muted, maxWidth: "50ch" }}>
            Connectez un tableau, posez une question. Vous verrez en une minute
            si PinAI vous fait gagner du temps.
          </p>
          <HLink
            href="/connexion?mode=signup"
            style={{
              marginTop: 8,
              padding: "14px 26px",
              background: c.accent,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              boxShadow: `4px 4px 0 ${c.ink}`,
              fontWeight: 600,
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            Essayer gratuitement
          </HLink>
        </div>
      </section>
    </SiteShell>
  );
}
