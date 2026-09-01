"use client";

import { useState } from "react";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

const SUBJECTS = [
  {
    key: "support",
    label: "Aide à l'utilisation",
    ph: "Décrivez ce que vous tentez de faire et ce qui bloque. La date et l'heure de la conversation concernée nous aident beaucoup.",
  },
  {
    key: "billing",
    label: "Facturation",
    ph: "Numéro de facture ou adresse e-mail du compte concerné.",
  },
  {
    key: "studio",
    label: "Forfait Studio",
    ph: "Combien de personnes dans l'équipe, et pour quel usage ?",
  },
  { key: "press", label: "Presse", ph: "Votre média, votre sujet et votre échéance." },
];

const CARDS = [
  {
    title: "Un incident en cours ?",
    body: "L'état des services est publié en temps réel, incidents passés compris.",
    cta: "Voir la page de statut →",
    href: "/statut",
  },
  {
    title: "Question fréquente",
    body: "Quota, résiliation, confidentialité : la réponse est peut-être déjà en ligne.",
    cta: "Lire la FAQ →",
    href: "/tarifs",
  },
  {
    title: "Équipes et écoles",
    body: "Tarif réduit pour les associations et les établissements scolaires, sur demande.",
    cta: "Voir le forfait Studio →",
    href: "/tarifs",
  },
];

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

export function ContactView() {
  const [subject, setSubject] = useState("support");
  const [sent, setSent] = useState(false);

  const current = SUBJECTS.find((s) => s.key === subject) ?? SUBJECTS[0];

  // Le formulaire n'est pas encore relié à un backend : on rejoue le retour
  // visuel de la maquette.
  const onSend = () => {
    setSent(true);
    setTimeout(() => setSent(false), 2500);
  };

  return (
    <SiteShell>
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
              Écrivez-nous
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
              Deux personnes lisent cette boîte. Réponse sous un jour ouvré en
              moyenne, deux au plus fort de la semaine.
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
                {SUBJECTS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSubject(s.key)}
                    style={{
                      padding: "7px 14px",
                      fontSize: 13.5,
                      fontWeight: s.key === subject ? 600 : 400,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      cursor: "pointer",
                      background: s.key === subject ? c.blush : "transparent",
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
                placeholder={current.ph}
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
                <a href="mailto:bonjour@pinai.ch" style={{ color: c.accent }}>
                  bonjour@pinai.ch
                </a>
              </span>
            </div>
          </div>
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {CARDS.map((card) => (
            <div
              key={card.title}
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
            <span>PinAI Sàrl</span>
            <span>Avenue de la Gare 12</span>
            <span>1003 Lausanne, Suisse</span>
          </div>
        </aside>
      </section>
    </SiteShell>
  );
}
