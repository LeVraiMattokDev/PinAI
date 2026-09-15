import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { Apparait } from "@/components/ui/anim";
import Image from "next/image";
import { getDoc } from "@/lib/cms/content";
import { auth } from "@/lib/auth";
import { c, f, line } from "@/lib/theme";

export const dynamic = "force-dynamic";

type Landing = {
  badge: string;
  title: string;
  subtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  note: string;
  captionLabel: string;
  featuresTitle: string;
  features: { n: string; title: string; body: string }[];
  featuresLink: string;
  memoryNotes: string[];
  memoryFoot: string;
  closingTitle: string;
  closingBody: string;
  closingCta: string;
};

export default async function LandingPage() {
  const [d, session] = await Promise.all([getDoc<Landing>("landing"), auth()]);

  /**
   * Un visiteur déjà connecté se voyait proposer « Créer un compte » dans le
   * héros et en bas de page, alors que l'en-tête affichait « Ouvrir l'app » et
   * son nom. On aligne les deux appels à l'action sur la barre de navigation.
   */
  const connecte = Boolean(session?.user?.id);
  const cta = connecte
    ? { href: "/chat", principal: "Ouvrir l’app", final: "Ouvrir l’app" }
    : { href: "/connexion?mode=signup", principal: d.ctaPrimary, final: d.closingCta };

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
          {d.badge}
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
          {d.title}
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
          {d.subtitle}
        </p>
        <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
          <HLink
            href={cta.href}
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
            {cta.principal}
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
            {d.ctaSecondary}
          </HLink>
        </div>
        <span style={{ fontSize: 13, color: c.faint, fontFamily: f.mono }}>
          {d.note}
        </span>
        <Link
          href="/documentation"
          style={{
            marginTop: -8,
            fontSize: 13.5,
            fontWeight: 600,
            color: c.ink,
            borderBottom: `1.5px solid ${c.accent}`,
          }}
        >
          Lire la documentation →
        </Link>
      </section>

      <Apparait>
      <section
        id="produit"
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 84px" }}
      >
        <div
          style={{
            border: `2px solid ${c.ink}`,
            borderRadius: 18,
            boxShadow: `6px 6px 0 ${c.ink}`,
            background: c.sand,
            padding: 20,
          }}
        >
          {/* Capture de l'écran de conversation, refaite par `npm run apercu`
              depuis /apercu : c'est la vraie interface, pas une maquette. */}
          <Image
            src="/apercu-chat.png"
            alt={d.captionLabel}
            width={2800}
            height={1760}
            priority
            sizes="(max-width: 1160px) 100vw, 1040px"
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              border: `1.5px solid ${c.ink}`,
              borderRadius: 10,
            }}
          />
        </div>
      </section>
      </Apparait>

      {/*
        Le cœur de l'argument n'est pas une grille de trois cartes : c'est ce
        que PinAI retient, lisible ligne à ligne. On montre donc le panneau
        lui-même, à côté des arguments plutôt qu'au-dessus, dans deux colonnes
        de largeurs différentes. Il remonte sur la bordure de section : c'est
        ce qui casse l'alignement sage du reste de la page.
      */}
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
            display: "grid",
            gridTemplateColumns: "1fr 0.82fr",
            gap: 52,
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
            <h2
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 40,
                letterSpacing: "-0.015em",
                maxWidth: "18ch",
              }}
            >
              {d.featuresTitle}
            </h2>

            {/* Les arguments s'enchaînent, séparés d'un filet. Numérotés dans
                trois cartes égales, ils se lisaient comme un gabarit. */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              {d.features.map((feat, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    gap: 16,
                    padding: "18px 0",
                    borderTop: i === 0 ? "none" : `1.5px solid ${line(0.18)}`,
                  }}
                >
                  <span
                    style={{
                      flex: "none",
                      width: 22,
                      paddingTop: 4,
                      fontFamily: f.mono,
                      fontSize: 12.5,
                      color: c.faint,
                    }}
                  >
                    {feat.n}
                  </span>
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 5 }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: f.serif,
                        fontWeight: 500,
                        fontSize: 21,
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
              {d.featuresLink}
            </Link>
          </div>

          <div
            className="r-remonte"
            style={{
              marginTop: -46,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div
              style={{
                background: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
                boxShadow: `6px 6px 0 ${c.ink}`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "14px 18px",
                  borderBottom: `2px solid ${c.ink}`,
                  background: c.sand,
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 12,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: c.faint,
                  }}
                >
                  Mémoire
                </span>
                <span
                  aria-hidden
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    width: 38,
                    height: 21,
                    padding: 2,
                    background: c.accent,
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 999,
                  }}
                >
                  <span
                    style={{
                      width: 15,
                      height: 15,
                      background: c.card,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: "50%",
                    }}
                  />
                </span>
              </div>

              <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {d.memoryNotes.map((note, i) => (
                  <li
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: 12,
                      padding: "13px 18px",
                      borderTop: i === 0 ? "none" : `1.5px solid ${line(0.14)}`,
                      fontSize: 14.5,
                      textWrap: "pretty",
                    }}
                  >
                    <span style={{ flex: 1 }}>{note}</span>
                    <span
                      aria-hidden
                      style={{
                        flex: "none",
                        fontFamily: f.mono,
                        fontSize: 12,
                        color: c.faint,
                        letterSpacing: "0.14em",
                      }}
                    >
                      corriger · retirer
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p
              style={{
                margin: 0,
                paddingRight: 6,
                fontSize: 13.5,
                color: c.muted,
                textAlign: "right",
              }}
            >
              {d.memoryFoot}
            </p>
          </div>
        </div>
      </section>

      <Apparait>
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
            {d.closingTitle}
          </h2>
          <p style={{ margin: 0, color: c.muted, maxWidth: "50ch" }}>
            {d.closingBody}
          </p>
          <HLink
            href={cta.href}
            style={{
              marginTop: 8,
              padding: "14px 26px",
              background: c.accentDeep,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              boxShadow: `4px 4px 0 ${c.ink}`,
              fontWeight: 600,
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            {cta.final}
          </HLink>
        </div>
      </section>
      </Apparait>
    </SiteShell>
  );
}
