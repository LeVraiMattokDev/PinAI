"use client";

import { useState } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

const HEAD = ["", "Découverte", "Atelier", "Studio"];

const ROWS = [
  ["Messages / mois", "50", "≈ 1 500", "Illimités"],
  ["Réflexion approfondie", "—", "Incluse", "Incluse"],
  ["Mémoire persistante", "Oui", "Oui", "Oui"],
  ["Lecture d'images", "—", "Oui", "Oui"],
  ["Historique des conversations", "7 jours", "Illimité", "Illimité"],
  ["Accès API", "—", "—", "Oui"],
];

const FAQ = [
  {
    q: "Que se passe-t-il quand j'atteins 100 % ?",
    a: "Le compteur est affiché mais rien n'est bloqué pour l'instant, et rien n'est facturé en plus sans que vous l'ayez demandé.",
  },
  {
    q: "Mes conversations servent-elles à entraîner un modèle ?",
    a: "Non. Elles servent uniquement à vous répondre, et disparaissent avec votre compte si vous le supprimez.",
  },
  {
    q: "Que retient exactement PinAI de moi ?",
    a: "Des notes courtes sur ce qui reste vrai : votre langue, votre métier, vos préférences de réponse. La liste est consultable dans le panneau « Mémoire », chaque note se corrige ou se supprime, et l'ensemble se coupe d'un interrupteur.",
  },
  {
    q: "Puis-je changer de forfait en cours de mois ?",
    a: "Oui, dans les deux sens. La différence est calculée au prorata sur la période restante.",
  },
];

/** Forfait tel que rendu par la page, dérivé de la base. */
export type PublicPlan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  priceMonthly: string;
  priceYearly: string | null;
  perLabel: string;
  perLabelYearly: string | null;
  features: string[];
  badge: string | null;
  highlighted: boolean;
};

export function TarifsView({ plans }: { plans: PublicPlan[] }) {
  const [yearly, setYearly] = useState(false);
  const hasYearly = plans.some((p) => p.priceYearly !== null);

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
          permanence dans l&apos;app. La mémoire est incluse partout, y compris
          sur l&apos;offre gratuite.
        </p>
        {hasYearly ? (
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
              Annuel
            </button>
          </div>
        ) : null}
      </section>

      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 76px" }}
      >
        {plans.length === 0 ? (
          <p
            style={{
              margin: 0,
              textAlign: "center",
              color: c.faint,
              fontSize: 15,
            }}
          >
            Aucun forfait publié pour l&apos;instant.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${Math.min(plans.length, 3)},1fr)`,
              gap: 22,
              alignItems: "start",
            }}
          >
            {plans.map((p) => {
              const showYearly = yearly && p.priceYearly !== null;
              return (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: "28px 26px",
                    background: p.highlighted ? c.blush : c.card,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    boxShadow: p.highlighted ? `5px 5px 0 ${c.ink}` : "none",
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
                    {p.badge ? (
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
                        {p.badge}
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
                      {showYearly ? p.priceYearly : p.priceMonthly}
                    </span>
                    <span style={{ fontSize: 14, color: c.muted }}>
                      {showYearly ? p.perLabelYearly ?? p.perLabel : p.perLabel}
                    </span>
                  </div>
                  {p.tagline ? (
                    <p style={{ margin: 0, color: c.muted, fontSize: 15 }}>
                      {p.tagline}
                    </p>
                  ) : null}
                  {p.features.length > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        paddingTop: 4,
                        borderTop: `1.5px solid ${line(0.2)}`,
                      }}
                    >
                      {p.features.map((it) => (
                        <div
                          key={it}
                          style={{ display: "flex", gap: 9, fontSize: 14.5 }}
                        >
                          <span style={{ color: c.accent }}>—</span>
                          <span>{it}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <HLink
                    href="/connexion?mode=signup"
                    style={{
                      marginTop: "auto",
                      textAlign: "center",
                      padding: "11px 18px",
                      background: p.highlighted ? c.accent : c.card,
                      color: p.highlighted ? c.card : c.ink,
                      border: `2px solid ${c.ink}`,
                      borderRadius: 11,
                      fontWeight: 600,
                    }}
                    hover={{ background: c.accentHover, color: c.card }}
                  >
                    Choisir {p.name}
                  </HLink>
                </div>
              );
            })}
          </div>
        )}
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
