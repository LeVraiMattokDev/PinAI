import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { prisma } from "@/lib/prisma";
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SERVICE_STATES,
  overallBackground,
  overallLabel,
  overallState,
} from "@/lib/status";
import { c, f, line } from "@/lib/theme";
import { FUSEAU } from "@/lib/dates";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Statut des services",
  "L'état en temps réel des services de PinAI, et l'historique des incidents. Nous hébergeons nous-mêmes : nous le disons quand ça tombe.",
  "/statut",
);

// L'état est administrable : la page ne peut pas être figée au build.
export const dynamic = "force-dynamic";

const stampFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default async function StatutPage() {
  const [services, incidents] = await Promise.all([
    prisma.service.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.incident.findMany({
      where: { isPublic: true },
      orderBy: { startedAt: "desc" },
      take: 20,
      include: { updates: { orderBy: { postedAt: "desc" } } },
    }),
  ]);

  const overall = overallState(services.map((s) => s.state));
  const open = incidents.filter((i) => i.status !== "RESOLVED");
  const lastResolved = incidents.find((i) => i.resolvedAt !== null);

  const metrics = [
    {
      label: "Services opérationnels",
      value: `${services.filter((s) => s.state === "OPERATIONAL").length} / ${services.length}`,
      note: services.length === 0 ? "aucun service déclaré" : "en ce moment",
    },
    {
      label: "Incidents ouverts",
      value: String(open.length),
      note: open.length === 0 ? "rien en cours" : "communication en cours",
    },
    {
      label: "Dernier incident clos",
      value: lastResolved?.resolvedAt
        ? dayFormat.format(lastResolved.resolvedAt)
        : "–",
      note: lastResolved ? lastResolved.title.slice(0, 40) : "aucun à ce jour",
    },
  ];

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
        {/* C'est le titre de la page : il était en `span`, si bien que /statut
            était la seule page publique sans h1. Le style ne change pas. */}
        <h1
          style={{
            margin: 0,
            fontFamily: f.mono,
            fontSize: 12.5,
            fontWeight: 400,
            color: c.faint,
          }}
        >
          Statut des services
        </h1>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "22px 26px",
            background: overallBackground(overall),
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
              background: SERVICE_STATES[overall].dot,
              border: `1.5px solid ${c.ink}`,
              display: "block",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontFamily: f.serif, fontSize: 28, lineHeight: 1.2 }}>
              {overallLabel(overall)}
            </span>
            <span style={{ fontSize: 13.5, color: c.muted, fontFamily: f.mono }}>
              Dernière vérification : {stampFormat.format(new Date())}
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
          {services.length === 0 ? (
            <p
              style={{
                margin: 0,
                padding: "18px 20px",
                fontSize: 14,
                color: c.faint,
              }}
            >
              Aucun service déclaré pour l&apos;instant.
            </p>
          ) : null}

          {services.map((s, i) => (
            <div
              key={s.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "16px 20px",
                borderTop: i === 0 ? "none" : `1.5px solid ${line(0.2)}`,
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  flex: "none",
                  borderRadius: "50%",
                  background: SERVICE_STATES[s.state].dot,
                  border: `1.5px solid ${c.ink}`,
                  display: "block",
                }}
              />
              <div
                style={{ display: "flex", flexDirection: "column", flex: 1 }}
              >
                <span style={{ fontWeight: 500, fontSize: 15 }}>{s.name}</span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: SERVICE_STATES[s.state].text,
                  }}
                >
                  {SERVICE_STATES[s.state].label}
                </span>
              </div>
              {s.uptime ? (
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 13,
                    minWidth: 64,
                    textAlign: "right",
                    color: c.muted,
                  }}
                >
                  {s.uptime}
                </span>
              ) : null}
            </div>
          ))}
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
        {metrics.map((m) => (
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

        {incidents.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14.5, color: c.faint }}>
            Aucun incident publié à ce jour.
          </p>
        ) : null}

        {incidents.map((i) => (
          <div
            key={i.id}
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
                  background: INCIDENT_SEVERITIES[i.severity].bg,
                  color: c.ink,
                }}
              >
                {INCIDENT_SEVERITIES[i.severity].label}
              </span>
              <span style={{ fontFamily: f.serif, fontSize: 21 }}>
                {i.title}
              </span>
              <span
                style={{
                  padding: "2px 9px",
                  fontSize: 11.5,
                  border: `1.5px solid ${line(0.35)}`,
                  borderRadius: 99,
                  color: c.muted,
                }}
              >
                {INCIDENT_STATUSES[i.status]}
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 13,
                  color: c.faint,
                  fontFamily: f.mono,
                }}
              >
                {dayFormat.format(i.startedAt)}
              </span>
            </div>

            {i.updates.map((u) => (
              <div
                key={u.id}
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
                  {new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(u.postedAt)}
                </span>
                <span style={{ textWrap: "pretty" }}>{u.body}</span>
              </div>
            ))}
          </div>
        ))}

        <p style={{ margin: "6px 0 0", fontSize: 14, color: c.faint }}>
          Pour être prévenu des incidents en cours, écrivez-nous à{" "}
          <Link href="/contact" style={{ color: c.accentDeep }}>
            contact@pinstudio.ch
          </Link>
          .
        </p>
      </section>
    </SiteShell>
  );
}
