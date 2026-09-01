import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { c, f, line } from "@/lib/theme";

export const metadata: Metadata = { title: "Statut des services" };

const OK = "#7E9A5E";
const WARN = "#D9A445";
const DOWN = "#C0553F";

/** 60 barres = 90 jours agrégés, avec quelques creux repris des maquettes. */
const bars = (dips: Record<number, string>) =>
  Array.from({ length: 60 }, (_, i) => dips[i] ?? OK);

const SERVICES = [
  {
    name: "Application web",
    label: "Opérationnel",
    color: c.greenText,
    uptime: "99,98 %",
    bars: bars({}),
  },
  {
    name: "API",
    label: "Opérationnel",
    color: c.greenText,
    uptime: "99,95 %",
    bars: bars({ 22: WARN }),
  },
  {
    name: "Indexation des tableaux",
    label: "Opérationnel",
    color: c.greenText,
    uptime: "99,81 %",
    bars: bars({ 34: DOWN, 35: WARN }),
  },
  {
    name: "Réflexion approfondie",
    label: "Opérationnel",
    color: c.greenText,
    uptime: "99,90 %",
    bars: bars({ 47: WARN }),
  },
  {
    name: "Exports et téléchargements",
    label: "Opérationnel",
    color: c.greenText,
    uptime: "100 %",
    bars: bars({}),
  },
];

const METRICS = [
  {
    label: "Disponibilité, 90 jours",
    value: "99,93 %",
    note: "objectif : 99,9 %",
  },
  { label: "Latence médiane", value: "410 ms", note: "réponse rapide, p50" },
  { label: "Incidents ouverts", value: "0", note: "dernier clos le 14 août" },
];

const INCIDENTS = [
  {
    severity: "Dégradé",
    bg: c.amberBg,
    fg: c.ink,
    title: "Indexation ralentie sur les grands tableaux",
    date: "14 août 2026",
    updates: [
      { t: "16:42", text: "Rétabli. Les tableaux en attente ont tous été indexés." },
      {
        t: "15:10",
        text: "Cause identifiée : une file de traitement saturée après la mise à jour v2.4.0. Reprise progressive.",
      },
      {
        t: "14:35",
        text: "Nous constatons des délais d'indexation supérieurs à dix minutes sur les tableaux de plus de 500 pins.",
      },
    ],
  },
  {
    severity: "Panne",
    bg: c.redBg,
    fg: c.ink,
    title: "API indisponible pendant 22 minutes",
    date: "3 juillet 2026",
    updates: [
      { t: "09:28", text: "Service rétabli, aucune donnée perdue." },
      {
        t: "09:06",
        text: "Panne d'un certificat expiré côté passerelle. Renouvellement en cours.",
      },
    ],
  },
];

export default function StatutPage() {
  return (
    <SiteShell>
      <section
        style={{
          maxWidth: 900,
          margin: "0 auto",
          padding: "56px 40px 28px",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          Statut des services
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "22px 26px",
            background: c.greenBg,
            border: `2px solid ${c.ink}`,
            borderRadius: 16,
            boxShadow: `4px 4px 0 ${c.ink}`,
          }}
        >
          <span
            style={{
              width: 14,
              height: 14,
              flex: "none",
              borderRadius: "50%",
              background: "#5F7A47",
              border: `1.5px solid ${c.ink}`,
              display: "block",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontFamily: f.serif, fontSize: 28, lineHeight: 1.2 }}>
              Tous les services sont opérationnels
            </span>
            <span
              style={{ fontSize: 13.5, color: c.muted, fontFamily: f.mono }}
            >
              Dernière vérification : 1 sept. 2026, 09:14 CEST
            </span>
          </div>
        </div>
      </section>

      <section
        style={{
          maxWidth: 900,
          margin: "0 auto",
          padding: "0 40px 44px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 26,
            }}
          >
            Composants
          </h2>
          <span style={{ fontSize: 13, color: c.faint, fontFamily: f.mono }}>
            90 derniers jours
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            border: `2px solid ${c.ink}`,
            borderRadius: 14,
            overflow: "hidden",
            background: c.card,
          }}
        >
          {SERVICES.map((s, i) => (
            <div
              key={s.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "16px 20px",
                borderTop: i === 0 ? "none" : `1.5px solid ${line(0.2)}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 190,
                }}
              >
                <span style={{ fontWeight: 500, fontSize: 15 }}>{s.name}</span>
                <span style={{ fontSize: 12.5, color: s.color }}>
                  {s.label}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  gap: 2,
                  alignItems: "center",
                  height: 26,
                }}
              >
                {s.bars.map((b, bi) => (
                  <span
                    key={bi}
                    style={{
                      flex: 1,
                      height: 26,
                      borderRadius: 2,
                      background: b,
                      display: "block",
                    }}
                  />
                ))}
              </div>
              <span
                style={{
                  fontFamily: f.mono,
                  fontSize: 13,
                  minWidth: 64,
                  textAlign: "right",
                }}
              >
                {s.uptime}
              </span>
            </div>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 12.5,
            color: c.faint,
            fontFamily: f.mono,
          }}
        >
          <span>3 juin</span>
          <span>1 sept.</span>
        </div>
      </section>

      <section
        style={{
          maxWidth: 900,
          margin: "0 auto",
          padding: "0 40px 40px",
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 16,
        }}
      >
        {METRICS.map((m) => (
          <div
            key={m.label}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              padding: 20,
              background: c.card,
              border: `1.5px solid ${line(0.35)}`,
              borderRadius: 13,
            }}
          >
            <span style={{ fontSize: 12.5, color: c.faint }}>{m.label}</span>
            <span style={{ fontFamily: f.serif, fontSize: 32, lineHeight: 1.1 }}>
              {m.value}
            </span>
            <span style={{ fontSize: 12.5, color: c.muted }}>{m.note}</span>
          </div>
        ))}
      </section>

      <section
        style={{
          maxWidth: 900,
          margin: "0 auto",
          padding: "0 40px 76px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 26,
          }}
        >
          Historique des incidents
        </h2>
        {INCIDENTS.map((i) => (
          <div
            key={i.title}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: "22px 24px",
              background: c.card,
              border: `1.5px solid ${line(0.35)}`,
              borderRadius: 14,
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
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  padding: "3px 10px",
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 99,
                  background: i.bg,
                  color: i.fg,
                }}
              >
                {i.severity}
              </span>
              <span style={{ fontFamily: f.serif, fontSize: 21 }}>
                {i.title}
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 13,
                  color: c.faint,
                  fontFamily: f.mono,
                }}
              >
                {i.date}
              </span>
            </div>
            {i.updates.map((u) => (
              <div
                key={u.t}
                style={{
                  display: "flex",
                  gap: 14,
                  fontSize: 14.5,
                  paddingTop: 8,
                  borderTop: `1.5px solid ${line(0.15)}`,
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 12.5,
                    color: c.faint,
                    flex: "none",
                    minWidth: 56,
                  }}
                >
                  {u.t}
                </span>
                <span style={{ textWrap: "pretty" }}>{u.text}</span>
              </div>
            ))}
          </div>
        ))}
        <p style={{ margin: "6px 0 0", fontSize: 14, color: c.faint }}>
          Pour être prévenu des incidents en cours, écrivez-nous à{" "}
          <Link href="/contact" style={{ color: c.accent }}>
            statut@pinai.ch
          </Link>
          .
        </p>
      </section>
    </SiteShell>
  );
}
