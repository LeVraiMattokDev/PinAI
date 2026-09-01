"use client";

import { useState } from "react";
import Link from "next/link";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

const labelStyle = {
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: "0.04em",
} as const;

const fieldStyle = {
  padding: "11px 13px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 10,
  fontSize: 15,
  color: c.ink,
  outline: "none",
} as const;

export type ContactContent = {
  title: string;
  intro: string;
  email: string;
  subjects: { label: string; ph: string }[];
  cards: { title: string; body: string; cta: string; href: string }[];
  address: string[];
};

export function ContactView({ content }: { content: ContactContent }) {
  const [subject, setSubject] = useState(0);
  const [sent, setSent] = useState(false);

  const current = content.subjects[subject] ?? content.subjects[0];

  // Le formulaire n'est pas encore relié à un backend : on rejoue le retour
  // visuel de la maquette.
  const onSend = () => {
    setSent(true);
    setTimeout(() => setSent(false), 2500);
  };

  return (
    <>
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
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 46,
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
              gap: 16,
              padding: "28px 30px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 18,
              boxShadow: `5px 5px 0 ${c.ink}`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <span style={labelStyle}>Sujet</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {content.subjects.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSubject(i)}
                    style={{
                      padding: "7px 14px",
                      fontSize: 13.5,
                      fontWeight: i === subject ? 600 : 400,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      cursor: "pointer",
                      background: i === subject ? c.blush : "transparent",
                      color: c.ink,
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <label style={labelStyle} htmlFor="contact-nom">
                  Nom
                </label>
                <input
                  id="contact-nom"
                  placeholder="Camille Moreau"
                  style={fieldStyle}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <label style={labelStyle} htmlFor="contact-email">
                  E-mail
                </label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="vous@exemple.ch"
                  style={fieldStyle}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <label style={labelStyle} htmlFor="contact-message">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={7}
                placeholder={current?.ph ?? ""}
                style={{
                  ...fieldStyle,
                  padding: "12px 13px",
                  lineHeight: 1.6,
                  resize: "vertical",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              <HButton
                onClick={onSend}
                style={{
                  padding: "12px 22px",
                  background: c.accent,
                  color: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  boxShadow: `3px 3px 0 ${c.ink}`,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
                hover={{ background: c.accentHover }}
              >
                {sent ? "Message envoyé ✓" : "Envoyer le message"}
              </HButton>
              <span style={{ fontSize: 13.5, color: c.faint }}>
                Ou directement :{" "}
                <a
                  href={`mailto:${content.email}`}
                  style={{ color: c.accent }}
                >
                  {content.email}
                </a>
              </span>
            </div>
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
                border: `1.5px solid ${line(0.35)}`,
                borderRadius: 14,
              }}
            >
              <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                {card.title}
              </span>
              <p
                style={{
                  margin: 0,
                  fontSize: 14.5,
                  color: c.muted,
                  textWrap: "pretty",
                }}
              >
                {card.body}
              </p>
              <Link
                href={card.href}
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: c.accent,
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
              border: `1.5px solid ${line(0.35)}`,
              borderRadius: 14,
              fontSize: 14.5,
              color: c.muted,
            }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 20, color: c.ink }}>
              Adresse
            </span>
            {content.address.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        </aside>
      </section>
    </>
  );
}
