import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { prisma } from "@/lib/prisma";
import {
  INCIDENT_SEVERITIES,
  SERVICE_STATES,
  overallBackground,
  overallState,
} from "@/lib/status";
import { c, f, line } from "@/lib/theme";
import { FUSEAU } from "@/lib/dates";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { T_ETATS_SERVICE, T_STATUT } from "@/lib/textes/etats-service";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_STATUT[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/statut");
}

// L'état est administrable : la page ne peut pas être figée au build.
export const dynamic = "force-dynamic";

export default async function StatutPage() {
  const lng = await langue();
  const t = T_STATUT[lng];
  const etats = T_ETATS_SERVICE[lng];
  const locale = localeIntl(lng);
  const stampFormat = new Intl.DateTimeFormat(locale, {
    timeZone: FUSEAU,
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  const dayFormat = new Intl.DateTimeFormat(locale, {
    timeZone: FUSEAU,
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const hourFormat = new Intl.DateTimeFormat(locale, {
    timeZone: FUSEAU,
    hour: "2-digit",
    minute: "2-digit",
  });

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
      label: t.servicesOperationnels,
      value: `${services.filter((s) => s.state === "OPERATIONAL").length} / ${services.length}`,
      note: services.length === 0 ? t.aucunServiceDeclare : t.enCeMoment,
    },
    {
      label: t.incidentsOuverts,
      value: String(open.length),
      note: open.length === 0 ? t.rienEnCours : t.suiviEnCours,
    },
    {
      label: t.dernierClos,
      value: lastResolved?.resolvedAt
        ? dayFormat.format(lastResolved.resolvedAt)
        : "–",
      note: lastResolved ? lastResolved.title.slice(0, 40) : t.aucunADate,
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
            fontSize: 14,
            fontWeight: 400,
            color: c.faint,
          }}
        >
          {t.titre}
        </h1>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "22px 26px",
            background: overallBackground(overall),
            border: `1px solid ${c.edge}`,
            borderRadius: 16,
            boxShadow: c.ombre,
          }}
        >
          <span
            style={{
              width: 14,
              height: 14,
              flex: "none",
              borderRadius: "50%",
              background: SERVICE_STATES[overall].dot,
              border: `1px solid ${c.edge}`,
              display: "block",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontFamily: f.affiche, fontSize: 30, lineHeight: 1.2 }}>
              {etats.global[overall]}
            </span>
            <span style={{ fontSize: 15, color: c.muted, fontFamily: f.mono }}>
              {t.derniereVerification(stampFormat.format(new Date()))}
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
            fontFamily: f.titre,
            fontWeight: 500,
            fontSize: 28,
          }}
        >
          {t.composants}
        </h2>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            border: `1px solid ${c.edge}`,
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
                fontSize: 16,
                color: c.faint,
              }}
            >
              {t.aucunService}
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
                borderTop: i === 0 ? "none" : `1px solid ${line(0.2)}`,
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  flex: "none",
                  borderRadius: "50%",
                  background: SERVICE_STATES[s.state].dot,
                  border: `1px solid ${c.edge}`,
                  display: "block",
                }}
              />
              <div
                style={{ display: "flex", flexDirection: "column", flex: 1 }}
              >
                <span style={{ fontWeight: 500, fontSize: 17 }}>{s.name}</span>
                <span
                  style={{
                    fontSize: 14,
                    color: SERVICE_STATES[s.state].text,
                  }}
                >
                  {etats.service[s.state]}
                </span>
              </div>
              {s.uptime ? (
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 14.5,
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
              border: `1px solid ${line(0.35)}`,
              borderRadius: 13,
            }}
          >
            <span style={{ fontSize: 14, color: c.faint }}>{m.label}</span>
            <span style={{ fontFamily: f.affiche, fontSize: 35, lineHeight: 1.1 }}>
              {m.value}
            </span>
            <span style={{ fontSize: 14, color: c.muted }}>{m.note}</span>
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
            fontFamily: f.titre,
            fontWeight: 500,
            fontSize: 28,
          }}
        >
          {t.historique}
        </h2>

        {incidents.length === 0 ? (
          <p style={{ margin: 0, fontSize: 16.5, color: c.faint }}>
            {t.aucunIncident}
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
              border: `1px solid ${line(0.35)}`,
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
                  fontSize: 12.5,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  padding: "3px 10px",
                  border: `1px solid ${c.edge}`,
                  borderRadius: 99,
                  background: INCIDENT_SEVERITIES[i.severity].bg,
                  color: c.ink,
                }}
              >
                {etats.gravite[i.severity]}
              </span>
              <span style={{ fontFamily: f.titre, fontSize: 23 }}>
                {i.title}
              </span>
              <span
                style={{
                  padding: "2px 9px",
                  fontSize: 13,
                  border: `1px solid ${line(0.35)}`,
                  borderRadius: 99,
                  color: c.muted,
                }}
              >
                {etats.suivi[i.status]}
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 14.5,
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
                  fontSize: 16.5,
                  paddingTop: 8,
                  borderTop: `1px solid ${line(0.15)}`,
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 14,
                    color: c.faint,
                    flex: "none",
                    minWidth: 56,
                  }}
                >
                  {hourFormat.format(u.postedAt)}
                </span>
                <span style={{ textWrap: "pretty" }}>{u.body}</span>
              </div>
            ))}
          </div>
        ))}

        <p style={{ margin: "6px 0 0", fontSize: 16, color: c.faint }}>
          {t.prevenir}
          <Link href="/contact" style={{ color: c.accentDeep }}>
            contact@pinstudio.ch
          </Link>
          .
        </p>
      </section>
    </SiteShell>
  );
}
