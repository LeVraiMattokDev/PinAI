"use client";

import { useState } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

const HEAD = ["", "Découverte", "Atelier", "Studio"];

const ROWS = [
  ["Messages rapides / mois", "50", "≈ 1 500", "Illimités"],
  ["Réflexion approfondie", "—", "Incluse", "Incluse"],
  ["Tableaux connectés", "1", "10", "Illimités"],
  ["Historique", "7 jours", "Illimité", "Illimité"],
  ["Exports CSV / Markdown", "—", "Oui", "Oui"],
  ["Accès API", "—", "—", "Oui"],
];

const FAQ = [
  {
    q: "Que se passe-t-il quand j'atteins 100 % ?",
    a: "Les réponses rapides continuent en file d'attente ralentie jusqu'au renouvellement. Rien n'est facturé en plus sans que vous l'ayez demandé.",
  },
  {
    q: "Mes pins servent-ils à entraîner un modèle ?",
    a: "Non. Vos tableaux sont utilisés uniquement pour répondre à vos questions et sont supprimés de l'index dès que vous les déconnectez.",
  },
  {
    q: "Puis-je changer de forfait en cours de mois ?",
    a: "Oui, dans les deux sens. La différence est calculée au prorata sur la période restante.",
  },
  {
    q: "Y a-t-il un tarif pour les associations et les écoles ?",
    a: "Le forfait Studio est à moitié prix sur demande, sur présentation d'un justificatif.",
  },
];

function plans(yearly: boolean) {
  return [
    {
      name: "Découverte",
      price: "0 €",
      per: "/ mois",
      body: "Pour tester sur un tableau.",
      items: [
        "1 tableau connecté",
        "50 messages rapides par mois",
        "Historique sur 7 jours",
      ],
      cta: "Créer un compte",
      href: "/connexion?mode=signup",
      bg: c.card,
      shadow: "none",
      ctaBg: c.card,
      ctaFg: c.ink,
      tag: null as string | null,
    },
    {
      name: "Atelier",
      price: yearly ? "9,60 €" : "12 €",
      per: yearly ? "/ mois, à l'année" : "/ mois",
      body: "Pour un usage régulier et personnel.",
      items: [
        "10 tableaux connectés",
        "Réflexion approfondie incluse",
        "Quota affiché en %",
        "Exports CSV et Markdown",
      ],
      cta: "Choisir Atelier",
      href: "/connexion?mode=signup",
      bg: c.blush,
      shadow: `5px 5px 0 ${c.ink}`,
      ctaBg: c.accent,
      ctaFg: c.card,
      tag: "Populaire" as string | null,
    },
    {
      name: "Studio",
      price: yearly ? "27,20 €" : "34 €",
      per: yearly ? "/ mois / siège, à l'année" : "/ mois / siège",
      body: "Pour les équipes qui partagent des tableaux.",
      items: [
        "Tableaux illimités",
        "Espaces partagés",
        "Accès API",
        "Support sous 24 h",
      ],
      cta: "Parler à l'équipe",
      href: "/contact",
      bg: c.card,
      shadow: "none",
      ctaBg: c.card,
      ctaFg: c.ink,
      tag: null as string | null,
    },
  ];
}

export function TarifsView() {
  const [yearly, setYearly] = useState(false);

  const cells = [HEAD, ...ROWS].flatMap((row, ri) =>
    row.map((v, ci) => ({
      key: `${ri}-${ci}`,
      v: v || " ",
      top: ri === 0 ? "none" : `1.5px solid ${line(0.2)}`,
      left: ci === 0 ? "none" : `1.5px solid ${line(0.2)}`,
      weight: ri === 0 || ci === 0 ? 600 : 400,
      color: v === "—" ? "#A0917F" : c.ink,
      bg: ri === 0 ? c.blush : "transparent",
    }))
  );

  return (
    <SiteShell active="tarifs">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "68px 40px 40px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          textAlign: "center",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 56,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          Tarifs
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "52ch",
            fontSize: 18.5,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          Le quota s&apos;exprime en pourcentage d&apos;usage mensuel, visible en
          permanence dans l&apos;app. Changement de forfait ou résiliation à tout
          moment.
        </p>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginTop: 8,
            padding: 5,
            background: c.sand,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 99,
          }}
        >
          <button
            type="button"
            onClick={() => setYearly(false)}
            style={{
              padding: "7px 16px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
              background: yearly ? "transparent" : c.card,
              color: c.ink,
            }}
          >
            Mensuel
          </button>
          <button
            type="button"
            onClick={() => setYearly(true)}
            style={{
              padding: "7px 16px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
              background: yearly ? c.card : "transparent",
              color: c.ink,
            }}
          >
            Annuel · −20 %
          </button>
        </div>
      </section>

      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 76px" }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 22,
            alignItems: "start",
          }}
        >
          {plans(yearly).map((p) => (
            <div
              key={p.name}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: "28px 26px",
                background: p.bg,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
                boxShadow: p.shadow,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <span style={{ fontFamily: f.serif, fontSize: 24 }}>
                  {p.name}
                </span>
                {p.tag ? (
                  <span
                    style={{
                      padding: "4px 10px",
                      fontSize: 11.5,
                      fontWeight: 600,
                      background: c.accent,
                      color: c.card,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                    }}
                  >
                    {p.tag}
                  </span>
                ) : null}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 6,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontFamily: f.serif,
                    fontSize: 44,
                    lineHeight: 1,
                    whiteSpace: "nowrap",
                    flex: "none",
                  }}
                >
                  {p.price}
                </span>
                <span style={{ fontSize: 14, color: c.muted }}>{p.per}</span>
              </div>
              <p style={{ margin: 0, color: c.muted, fontSize: 15 }}>
                {p.body}
              </p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  paddingTop: 4,
                  borderTop: `1.5px solid ${line(0.2)}`,
                }}
              >
                {p.items.map((it) => (
                  <div key={it} style={{ display: "flex", gap: 9, fontSize: 14.5 }}>
                    <span style={{ color: c.accent }}>—</span>
                    <span>{it}</span>
                  </div>
                ))}
              </div>
              <HLink
                href={p.href}
                style={{
                  marginTop: 6,
                  textAlign: "center",
                  padding: "11px 18px",
                  background: p.ctaBg,
                  color: p.ctaFg,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  fontWeight: 600,
                }}
                hover={{ background: c.accentHover, color: c.card }}
              >
                {p.cta}
              </HLink>
            </div>
          ))}
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "64px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 34,
              letterSpacing: "-0.015em",
            }}
          >
            Ce que couvre le quota
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4,1fr)",
              gap: 0,
              border: `2px solid ${c.ink}`,
              borderRadius: 14,
              overflow: "hidden",
              background: c.card,
            }}
          >
            {cells.map((cell) => (
              <div
                key={cell.key}
                style={{
                  padding: "14px 16px",
                  fontSize: 14.5,
                  borderTop: cell.top,
                  borderLeft: cell.left,
                  fontWeight: cell.weight,
                  color: cell.color,
                  background: cell.bg,
                }}
              >
                {cell.v}
              </div>
            ))}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: c.faint,
              maxWidth: "60ch",
            }}
          >
            Un message en réflexion approfondie consomme environ trois fois un
            message rapide. Le pourcentage se remet à zéro à la date
            d&apos;anniversaire de l&apos;abonnement.
          </p>
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}` }}>
        <div
          style={{
            maxWidth: 820,
            margin: "0 auto",
            padding: "72px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <h2
            style={{
              margin: "0 0 18px",
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 34,
              letterSpacing: "-0.015em",
            }}
          >
            Questions fréquentes
          </h2>
          {FAQ.map((item) => (
            <div
              key={item.q}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                padding: "20px 0",
                borderTop: `1.5px solid ${line(0.25)}`,
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontFamily: f.serif,
                  fontWeight: 500,
                  fontSize: 21,
                }}
              >
                {item.q}
              </h3>
              <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
