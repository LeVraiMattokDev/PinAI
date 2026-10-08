import Link from "next/link";
import { textesServeur } from "@/lib/langue";
import { T_CONTACT } from "@/lib/textes/contact";
import { c, f, line } from "@/lib/theme";

/**
 * Page Contact.
 *
 * Il n'y a volontairement pas de formulaire : sans backend d'envoi, un
 * formulaire qui affiche « Message envoyé » sans rien envoyer trompe le
 * visiteur. On donne l'adresse en clair, avec des sujets pré-remplis.
 */

export type ContactContent = {
  title: string;
  intro: string;
  email: string;
  subjects: { label: string; ph: string }[];
  cards: { title: string; body: string; cta: string; href: string }[];
  address: string[];
};

export async function ContactView({ content }: { content: ContactContent }) {
  const t = await textesServeur(T_CONTACT);
  return (
    <section
      style={{
        maxWidth: 1060,
        margin: "0 auto",
        padding: "60px 40px 80px",
        display: "grid",
        gridTemplateColumns: "1fr 330px",
        gap: 52,
        alignItems: "start",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 22,
          minWidth: 0,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1
            style={{
              margin: 0,
              fontFamily: f.affiche,
              fontWeight: 500,
              fontSize: 49,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
            }}
          >
            {content.title}
          </h1>
          <p
            style={{
              margin: 0,
              maxWidth: "52ch",
              fontSize: 17.5,
              color: c.muted,
              textWrap: "pretty",
            }}
          >
            {content.intro}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
            padding: "28px 30px",
            background: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 18,
            boxShadow: c.ombre,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 14.5, color: c.faint }}>
              {t.ecrireDirectement}
            </span>
            <a
              href={`mailto:${content.email}`}
              style={{
                fontFamily: f.affiche,
                fontSize: 33,
                lineHeight: 1.2,
                color: c.ink,
                width: "fit-content",
                borderBottom: `2px solid ${c.accent}`,
              }}
            >
              {content.email}
            </a>
          </div>

          {content.subjects.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 9,
                paddingTop: 16,
                borderTop: `1px solid ${line(0.2)}`,
              }}
            >
              <span style={{ fontSize: 14.5, color: c.faint }}>
                {t.choisirSujet}
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {content.subjects.map((s, i) => (
                  <a
                    key={i}
                    href={`mailto:${content.email}?subject=${encodeURIComponent(
                      s.label
                    )}&body=${encodeURIComponent(s.ph)}`}
                    style={{
                      padding: "7px 14px",
                      fontSize: 15,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 99,
                      background: c.paper,
                      color: c.ink,
                    }}
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {content.cards.map((card, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              padding: "20px 22px",
              background: c.sand,
              border: `1px solid ${line(0.35)}`,
              borderRadius: 14,
            }}
          >
            <span style={{ fontFamily: f.titre, fontSize: 22 }}>
              {card.title}
            </span>
            <p
              style={{
                margin: 0,
                fontSize: 16.5,
                color: c.muted,
                textWrap: "pretty",
              }}
            >
              {card.body}
            </p>
            <Link
              href={card.href}
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: c.accentDeep,
                marginTop: 2,
              }}
            >
              {card.cta}
            </Link>
          </div>
        ))}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            padding: "20px 22px",
            background: c.card,
            border: `1px solid ${line(0.35)}`,
            borderRadius: 14,
            fontSize: 16.5,
            color: c.muted,
          }}
        >
          <span style={{ fontFamily: f.titre, fontSize: 22, color: c.ink }}>
            {t.adresse}
          </span>
          {content.address.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </aside>
    </section>
  );
}
