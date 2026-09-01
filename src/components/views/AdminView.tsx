"use client";

import { useState } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { c, f, line } from "@/lib/theme";

/**
 * Console d'administration, portée depuis PinAI Admin.dc.html.
 *
 * Toutes les métriques sont celles de la maquette. La navigation latérale
 * change le titre de l'en-tête mais affiche le même tableau de bord : les
 * autres écrans (Comptes, Tableaux, Facturation…) restent à concevoir.
 */

const NAV = [
  { key: "overview", label: "Vue d'ensemble", title: "Vue d'ensemble", sub: "Activité du service et santé des abonnements" },
  { key: "accounts", label: "Comptes", title: "Comptes", sub: "1 284 comptes actifs" },
  { key: "boards", label: "Tableaux", title: "Tableaux indexés", sub: "9 412 tableaux, 1,2 M de pins" },
  { key: "billing", label: "Facturation", title: "Facturation", sub: "Abonnements, factures et impayés" },
  { key: "support", label: "Support", title: "Support", sub: "File de tickets", badge: "7" },
  { key: "flags", label: "Fonctions", title: "Fonctions activables", sub: "Déploiement progressif" },
  { key: "logs", label: "Journaux", title: "Journaux", sub: "30 derniers jours" },
] as const;

const CHART = [
  42, 51, 47, 63, 58, 71, 44, 39, 66, 74, 69, 81, 77, 62, 58, 84, 91, 79, 73,
  88, 95, 68, 61, 92, 99, 87, 94, 103, 97, 112,
];

const KPIS = [
  { label: "Comptes actifs", value: "1 284", delta: "+48 sur 30 j", color: c.greenText },
  { label: "Messages / jour", value: "9 730", delta: "+12,4 %", color: c.greenText },
  { label: "Quota moyen consommé", value: "61 %", delta: "+4 pts", color: "#9C6B22" },
  { label: "Résiliations", value: "1,8 %", delta: "−0,3 pt", color: c.greenText },
];

const PLANS = [
  { name: "Atelier", count: "812", pct: "63%", color: c.accent },
  { name: "Studio", count: "224", pct: "18%", color: "#B9772F" },
  { name: "Découverte", count: "248", pct: "19%", color: "#C8BFA8" },
];

const ACCOUNTS = [
  { initials: "LR", name: "Léa Ruffieux", email: "lea.ruffieux@atelier-lr.ch", plan: "Atelier", q: 94, seen: "il y a 4 min", state: "Actif", stateBg: c.greenBg },
  { initials: "MD", name: "Studio Meyer & Dubois", email: "compta@meyerdubois.ch", plan: "Studio", q: 71, seen: "il y a 22 min", state: "Actif", stateBg: c.greenBg },
  { initials: "TB", name: "Thomas Berset", email: "t.berset@gmail.com", plan: "Découverte", q: 100, seen: "il y a 1 h", state: "Bloqué", stateBg: c.redBg },
  { initials: "AF", name: "Anne Faivre", email: "anne@faivre-design.fr", plan: "Atelier", q: 38, seen: "il y a 3 h", state: "Actif", stateBg: c.greenBg },
  { initials: "EC", name: "École cantonale d'art", email: "it@ecal-exemple.ch", plan: "Studio", q: 52, seen: "hier", state: "Actif", stateBg: c.greenBg },
  { initials: "JP", name: "Julien Perrin", email: "jp@perrin-studio.ch", plan: "Atelier", q: 12, seen: "il y a 6 j", state: "Impayé", stateBg: c.amberBg },
];

const FLAGS = [
  { key: "deep", name: "Réflexion approfondie", scope: "Tous les forfaits payants" },
  { key: "api", name: "Accès API", scope: "Forfait Studio uniquement" },
  { key: "beta", name: "Espaces partagés v2", scope: "42 comptes en test" },
  { key: "share", name: "Partage public d'une conversation", scope: "Désactivé — en revue juridique" },
] as const;

const TICKETS = [
  { tag: "Urgent", bg: c.redBg, subject: "Indexation bloquée sur un tableau de 1 200 pins", meta: "Studio Meyer & Dubois · ouvert il y a 35 min" },
  { tag: "Facturation", bg: c.amberBg, subject: "Demande de facture au nom de l'école", meta: "École cantonale d'art · il y a 2 h" },
  { tag: "Question", bg: c.blush, subject: "Comment exporter uniquement un groupe ?", meta: "Anne Faivre · il y a 4 h" },
  { tag: "Bug", bg: c.redBg, subject: "Le bouton copier renvoie un bloc vide sur Safari", meta: "Julien Perrin · hier" },
];

const RANGES = ["7 j", "30 j", "12 m"] as const;
const FILTERS = ["Tous", "Atelier", "Studio", "Quota > 90 %"] as const;

export function AdminView() {
  const [page, setPage] = useState<string>("overview");
  const [range, setRange] = useState<string>("30 j");
  const [filter, setFilter] = useState<string>("Tous");
  const [flags, setFlags] = useState<Record<string, boolean>>({
    deep: true,
    api: true,
    beta: false,
    share: false,
  });

  const current = NAV.find((n) => n.key === page) ?? NAV[0];
  const max = Math.max(...CHART);

  const accounts = ACCOUNTS.filter((a) =>
    filter === "Tous"
      ? true
      : filter === "Quota > 90 %"
        ? a.q > 90
        : a.plan === filter
  );

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        minHeight: 700,
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 15,
        lineHeight: 1.55,
        overflow: "hidden",
      }}
    >
      <aside
        style={{
          width: 236,
          flex: "none",
          display: "flex",
          flexDirection: "column",
          gap: 22,
          padding: "20px 16px",
          background: c.sand,
          borderRight: `2px solid ${c.ink}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 4px",
          }}
        >
          <LogoMark size={32} />
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 19 }}>PinAI</span>
            <span
              style={{
                fontSize: 11,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: c.faint,
              }}
            >
              Admin
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {NAV.map((n) => (
            <button
              key={n.key}
              type="button"
              onClick={() => setPage(n.key)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 9,
                cursor: "pointer",
                fontSize: 14.5,
                fontWeight: n.key === page ? 600 : 400,
                background: n.key === page ? c.blush : "transparent",
                border: `1.5px solid ${n.key === page ? c.ink : "transparent"}`,
                color: c.ink,
              }}
            >
              <span>{n.label}</span>
              {"badge" in n && n.badge ? (
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 11,
                    padding: "1px 7px",
                    background: c.accent,
                    color: c.card,
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 99,
                  }}
                >
                  {n.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              padding: "12px 13px",
              background: c.card,
              border: `1.5px solid ${line(0.35)}`,
              borderRadius: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12.5,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: c.green,
                  display: "block",
                }}
              />
              Services opérationnels
            </div>
            <Link href="/statut" style={{ fontSize: 12, color: c.faint }}>
              Voir la page de statut →
            </Link>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 6px",
              borderTop: `1.5px solid ${line(0.18)}`,
              paddingTop: 12,
              textAlign: "left",
              color: c.ink,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                flex: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.clay,
                border: `1.5px solid ${c.ink}`,
                borderRadius: "50%",
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              CM
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                lineHeight: 1.25,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 500 }}>
                Camille Moreau
              </span>
              <span style={{ fontSize: 11.5, color: c.faint }}>
                Administratrice
              </span>
            </div>
          </div>
        </div>
      </aside>

      <main
        style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "15px 28px",
            borderBottom: `2px solid ${c.ink}`,
          }}
        >
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 21 }}>
              {current.title}
            </span>
            <span style={{ fontSize: 12, color: c.faint }}>{current.sub}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input
              placeholder="Rechercher un compte, un tableau…"
              aria-label="Rechercher"
              style={{
                padding: "8px 13px",
                minWidth: 250,
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 9,
                fontSize: 14,
                color: c.ink,
                outline: "none",
              }}
            />
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                style={{
                  padding: "7px 13px",
                  fontSize: 13.5,
                  fontWeight: r === range ? 600 : 400,
                  background: r === range ? c.blush : c.card,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </header>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "24px 28px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4,1fr)",
              gap: 16,
            }}
          >
            {KPIS.map((k) => (
              <div
                key={k.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 5,
                  padding: "18px 20px",
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 14,
                }}
              >
                <span style={{ fontSize: 12.5, color: c.faint }}>{k.label}</span>
                <span
                  style={{ fontFamily: f.serif, fontSize: 33, lineHeight: 1.05 }}
                >
                  {k.value}
                </span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: k.color,
                    fontFamily: f.mono,
                  }}
                >
                  {k.delta}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.6fr 1fr",
              gap: 16,
              alignItems: "start",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: "20px 22px",
                background: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                  Messages traités par jour
                </span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: c.faint,
                    fontFamily: f.mono,
                  }}
                >
                  {range === "7 j"
                    ? "7 derniers jours"
                    : range === "30 j"
                      ? "30 derniers jours"
                      : "12 derniers mois"}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 5,
                  height: 190,
                }}
              >
                {CHART.map((v, i) => {
                  const total = Math.round((v / max) * 100);
                  const deep = Math.round(total * 0.34);
                  return (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                        height: "100%",
                        gap: 2,
                      }}
                    >
                      <div
                        style={{
                          height: `${deep}%`,
                          background: c.accent,
                          border: `1.5px solid ${c.ink}`,
                          borderBottom: "none",
                          borderRadius: "4px 4px 0 0",
                        }}
                      />
                      <div
                        style={{
                          height: `${total - deep}%`,
                          background: c.blush,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: "0 0 4px 4px",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 18,
                  fontSize: 13,
                  color: c.muted,
                  paddingTop: 4,
                  borderTop: `1.5px solid ${line(0.2)}`,
                }}
              >
                {[
                  { label: "Réflexion approfondie", bg: c.accent },
                  { label: "Réponses rapides", bg: c.blush },
                ].map((l) => (
                  <span
                    key={l.label}
                    style={{ display: "flex", alignItems: "center", gap: 7 }}
                  >
                    <span
                      style={{
                        width: 11,
                        height: 11,
                        background: l.bg,
                        border: `1.5px solid ${c.ink}`,
                        borderRadius: 3,
                        display: "block",
                      }}
                    />
                    {l.label}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                padding: "20px 22px",
                background: c.sand,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
              }}
            >
              <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                Répartition des forfaits
              </span>
              {PLANS.map((p) => (
                <div
                  key={p.name}
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 14,
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{p.name}</span>
                    <span
                      style={{
                        fontFamily: f.mono,
                        fontSize: 13,
                        color: c.muted,
                      }}
                    >
                      {p.count} · {p.pct}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      background: c.card,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: p.pct,
                        background: p.color,
                      }}
                    />
                  </div>
                </div>
              ))}
              <div
                style={{
                  marginTop: 4,
                  paddingTop: 12,
                  borderTop: `1.5px solid ${line(0.2)}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                }}
              >
                <span style={{ fontSize: 12.5, color: c.faint }}>
                  Revenu récurrent mensuel
                </span>
                <span
                  style={{ fontFamily: f.serif, fontSize: 28, lineHeight: 1.1 }}
                >
                  28 640 CHF
                </span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: c.greenText,
                    fontFamily: f.mono,
                  }}
                >
                  +6,2 % vs mois dernier
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 16,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "16px 20px",
                borderBottom: `2px solid ${c.ink}`,
                background: c.sand,
              }}
            >
              <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                Comptes récents
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                {FILTERS.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setFilter(fl)}
                    style={{
                      padding: "5px 12px",
                      fontSize: 13,
                      fontWeight: fl === filter ? 600 : 400,
                      background: fl === filter ? c.blush : c.card,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      cursor: "pointer",
                      color: c.ink,
                    }}
                  >
                    {fl}
                  </button>
                ))}
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1fr 1fr 1.1fr 0.8fr",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: c.faint,
                padding: "10px 20px",
                borderBottom: `1.5px solid ${line(0.25)}`,
              }}
            >
              <span>Compte</span>
              <span>Forfait</span>
              <span>Quota</span>
              <span>Dernière activité</span>
              <span>État</span>
            </div>
            {accounts.map((a) => (
              <div
                key={a.email}
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr 1.1fr 0.8fr",
                  alignItems: "center",
                  padding: "13px 20px",
                  borderBottom: `1.5px solid ${line(0.14)}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 11,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: 31,
                      height: 31,
                      flex: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: c.clay,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: "50%",
                      fontSize: 11.5,
                      fontWeight: 600,
                    }}
                  >
                    {a.initials}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      lineHeight: 1.25,
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 500,
                        fontSize: 14.5,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {a.name}
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        color: c.faint,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {a.email}
                    </span>
                  </div>
                </div>
                <span style={{ fontSize: 14 }}>{a.plan}</span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    paddingRight: 16,
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      height: 7,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      background: c.sand,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${a.q}%`,
                        background:
                          a.q >= 90 ? c.red : a.q >= 70 ? c.amber : c.accent,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: f.mono,
                      fontSize: 12,
                      minWidth: 34,
                      textAlign: "right",
                    }}
                  >
                    {a.q}%
                  </span>
                </div>
                <span style={{ fontSize: 13.5, color: c.muted }}>{a.seen}</span>
                <span
                  style={{
                    justifySelf: "start",
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "3px 11px",
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 99,
                    background: a.stateBg,
                    color: c.ink,
                  }}
                >
                  {a.state}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 16,
              alignItems: "start",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: "20px 22px",
                background: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
              }}
            >
              <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                Fonctions activables
              </span>
              {FLAGS.map((fl) => (
                <div
                  key={fl.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "11px 0",
                    borderTop: `1.5px solid ${line(0.16)}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      lineHeight: 1.35,
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <span style={{ fontSize: 14.5, fontWeight: 500 }}>
                      {fl.name}
                    </span>
                    <span style={{ fontSize: 12.5, color: c.faint }}>
                      {fl.scope}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={fl.name}
                    aria-pressed={flags[fl.key]}
                    onClick={() =>
                      setFlags((prev) => ({ ...prev, [fl.key]: !prev[fl.key] }))
                    }
                    style={{
                      width: 44,
                      height: 25,
                      flex: "none",
                      borderRadius: 99,
                      border: `2px solid ${c.ink}`,
                      cursor: "pointer",
                      padding: 2,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: flags[fl.key] ? "flex-end" : "flex-start",
                      background: flags[fl.key] ? c.accent : c.clay,
                    }}
                  >
                    <span
                      style={{
                        width: 17,
                        height: 17,
                        borderRadius: "50%",
                        background: c.ink,
                        display: "block",
                      }}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: "20px 22px",
                background: c.sand,
                border: `2px solid ${c.ink}`,
                borderRadius: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                  File de support
                </span>
                <Link href="/contact" style={{ fontSize: 13, color: c.faint }}>
                  Tout voir →
                </Link>
              </div>
              {TICKETS.map((t) => (
                <div
                  key={t.subject}
                  style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "flex-start",
                    padding: "11px 0",
                    borderTop: `1.5px solid ${line(0.16)}`,
                  }}
                >
                  <span
                    style={{
                      flex: "none",
                      marginTop: 2,
                      fontSize: 10.5,
                      fontWeight: 600,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      padding: "2px 9px",
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                      background: t.bg,
                    }}
                  >
                    {t.tag}
                  </span>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      lineHeight: 1.4,
                      minWidth: 0,
                    }}
                  >
                    <span style={{ fontSize: 14.5, textWrap: "pretty" }}>
                      {t.subject}
                    </span>
                    <span style={{ fontSize: 12.5, color: c.faint }}>
                      {t.meta}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
