"use client";

import { useEffect, useState } from "react";
import { c, f, line } from "@/lib/theme";
import { nombre } from "@/lib/format";
import type { EtatDeployment, VersionPinCode } from "@/lib/admin/version";

/**
 * Onglet « Versions » de la console.
 *
 * Répond aux questions d'après-déploiement : le bon commit sert-il, les
 * migrations sont-elles passées, et sur quelles versions de PinCode tourne
 * encore le parc. Tout est en lecture seule — on constate, on n'agit pas
 * depuis une page web sur l'état d'un serveur.
 */

const jour = new Intl.DateTimeFormat("fr-CH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Zurich",
});

function Ligne({ label, valeur }: { label: string; valeur: React.ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(140px, 220px) 1fr",
        gap: 14,
        padding: "9px 0",
        borderBottom: `1.5px solid ${line(0.14)}`,
        fontSize: 14,
      }}
    >
      <span style={{ color: c.muted }}>{label}</span>
      <span style={{ fontFamily: f.mono, fontSize: 13, wordBreak: "break-all" }}>
        {valeur}
      </span>
    </div>
  );
}

function Cadre({
  titre,
  sous,
  children,
}: {
  titre: string;
  sous?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "20px 22px",
        background: c.card,
        border: `2px solid ${c.ink}`,
        borderRadius: 16,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
        <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 20 }}>
          {titre}
        </h2>
        {sous ? (
          <span style={{ fontSize: 12.5, color: c.faint }}>{sous}</span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function VersionsPanel({
  onError,
}: {
  onError: (message: string | null) => void;
}) {
  const [data, setData] = useState<{
    deploiement: EtatDeployment;
    pincode: VersionPinCode[];
  } | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/admin/version", {
          signal: controller.signal,
        });
        if (!res.ok) {
          const detail = await res.json().catch(() => null);
          onError(detail?.error ?? `Lecture impossible (${res.status}).`);
          return;
        }
        setData(await res.json());
      } catch {
        // Requête annulée par un changement d'onglet : rien à signaler.
      } finally {
        setChargement(false);
      }
    })();
    return () => controller.abort();
  }, [onError]);

  if (chargement) {
    return (
      <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
        Lecture de l&apos;état du déploiement…
      </p>
    );
  }
  if (!data) {
    return (
      <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
        Rien à montrer : la lecture a échoué.
      </p>
    );
  }

  const { deploiement: d, pincode } = data;
  const aProbleme =
    d.migrations.enAttente.length > 0 || d.migrations.enEchec.length > 0;
  const totalTaches = pincode.reduce((somme, v) => somme + v.taches, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <Cadre titre="Version en ligne" sous="ce que sert le processus en cours">
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Ligne label="Version annoncée" valeur={d.version} />
          <Ligne label="Environnement" valeur={d.environnement} />
          <Ligne
            label="Commit"
            valeur={
              d.commit ? (
                <>
                  {d.commit.slice(0, 12)}
                  {d.branche ? ` · ${d.branche}` : ""}
                </>
              ) : (
                "inconnu — ce build n'est pas passé par npm run deploy"
              )
            }
          />
          <Ligne
            label="Construit le"
            valeur={d.construitLe ? jour.format(new Date(d.construitLe)) : "—"}
          />
          <Ligne label="Identifiant de build" valeur={d.buildId ?? "—"} />
        </div>
      </Cadre>

      <Cadre
        titre="Migrations"
        sous={`${d.migrations.appliquees} appliquée(s) sur ${d.migrations.attendues} attendue(s)`}
      >
        {aProbleme ? (
          <div
            role="alert"
            style={{
              padding: "12px 14px",
              background: c.redBg,
              border: `1.5px solid ${c.red}`,
              borderRadius: 10,
              fontSize: 14,
            }}
          >
            {d.migrations.enEchec.length > 0 ? (
              <p style={{ margin: "0 0 6px" }}>
                <strong>Migration interrompue.</strong> Tant qu&apos;elle n&apos;est
                pas résolue, aucune autre ne passera :{" "}
                <code style={{ fontFamily: f.mono }}>
                  npx prisma migrate resolve --applied {d.migrations.enEchec[0]}
                </code>
              </p>
            ) : null}
            {d.migrations.enAttente.length > 0 ? (
              <p style={{ margin: 0 }}>
                <strong>
                  {d.migrations.enAttente.length} migration(s) jamais appliquée(s).
                </strong>{" "}
                Le code attend des colonnes qui n&apos;existent pas encore ; les
                erreurs qui suivront n&apos;auront aucun rapport apparent avec le
                déploiement. Lancez{" "}
                <code style={{ fontFamily: f.mono }}>npm run db:deploy</code>.
              </p>
            ) : null}
            <ul style={{ margin: "8px 0 0", paddingLeft: 20, fontFamily: f.mono, fontSize: 12.5 }}>
              {[...d.migrations.enEchec, ...d.migrations.enAttente].map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            La base porte exactement ce que le dépôt attend.
          </p>
        )}
      </Cadre>

      <Cadre
        titre="Parc PinCode"
        sous="versions vues sur les 30 derniers jours"
      >
        {pincode.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            Aucune tâche PinCode sur la période.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {pincode.map((v) => (
              <div
                key={v.version}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(140px, 1fr) 90px 1fr 150px",
                  alignItems: "center",
                  gap: 12,
                  fontSize: 13.5,
                }}
              >
                <span style={{ fontFamily: f.mono }}>{v.version}</span>
                <span style={{ color: c.muted }}>
                  {nombre(v.comptes)} compte{v.comptes > 1 ? "s" : ""}
                </span>
                <div
                  style={{
                    height: 12,
                    background: c.sand,
                    border: `1.5px solid ${line(0.25)}`,
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${totalTaches === 0 ? 0 : (v.taches / totalTaches) * 100}%`,
                      height: "100%",
                      background: c.accentDeep,
                    }}
                  />
                </div>
                <span
                  style={{
                    textAlign: "right",
                    fontSize: 12.5,
                    color: c.faint,
                    fontFamily: f.mono,
                  }}
                >
                  {jour.format(new Date(v.dernierSigne))}
                </span>
              </div>
            ))}
          </div>
        )}
      </Cadre>
    </div>
  );
}
