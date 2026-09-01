"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SERVICE_STATES,
  type IncidentSeverity,
  type IncidentStatus,
  type ServiceState,
} from "@/lib/status";
import type {
  AdminIncident,
  AdminService,
} from "@/components/admin/types";

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
} as const;

const select = { ...field, padding: "6px 9px", fontSize: 13, cursor: "pointer" };

export function StatusPanel({
  services,
  incidents,
  onError,
}: {
  services: AdminService[];
  incidents: AdminIncident[];
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [newService, setNewService] = useState({ name: "", slug: "" });
  const [draft, setDraft] = useState({
    title: "",
    severity: "DEGRADED" as IncidentSeverity,
    body: "",
  });
  const [reply, setReply] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function call(url: string, init: RequestInit) {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(url, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'opération a échoué (${res.status}).`);
        return false;
      }
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function addService() {
    const name = newService.name.trim();
    if (!name) return;
    const slug =
      newService.slug.trim() ||
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const ok = await call("/api/admin/services", {
      method: "POST",
      body: JSON.stringify({ name, slug, position: services.length }),
    });
    if (ok) setNewService({ name: "", slug: "" });
  }

  async function openIncident() {
    const title = draft.title.trim();
    if (title.length < 3) return;
    const ok = await call("/api/admin/incidents", {
      method: "POST",
      body: JSON.stringify({
        title,
        severity: draft.severity,
        body: draft.body.trim() || undefined,
      }),
    });
    if (ok) setDraft({ title: "", severity: "DEGRADED", body: "" });
  }

  async function postUpdate(incidentId: string) {
    const body = (reply[incidentId] ?? "").trim();
    if (body.length < 3) return;
    const ok = await call(`/api/admin/incidents/${incidentId}`, {
      method: "POST",
      body: JSON.stringify({ body }),
    });
    if (ok) setReply((prev) => ({ ...prev, [incidentId]: "" }));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* ─── Services ─────────────────────────────────────────────────── */}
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
            padding: "14px 20px",
            borderBottom: `2px solid ${c.ink}`,
            background: c.sand,
            fontFamily: f.serif,
            fontSize: 19,
          }}
        >
          Services
        </div>

        {services.length === 0 ? (
          <p style={{ margin: 0, padding: "18px 20px", fontSize: 14, color: c.faint }}>
            Aucun service. La page de statut restera vide tant qu&apos;il
            n&apos;y en a pas.
          </p>
        ) : null}

        {services.map((s) => (
          <div
            key={s.id}
            style={{
              display: "grid",
              gridTemplateColumns: "1.6fr 1.2fr 0.8fr auto",
              alignItems: "center",
              gap: 12,
              padding: "12px 20px",
              borderBottom: `1.5px solid ${line(0.14)}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  flex: "none",
                  borderRadius: "50%",
                  background: SERVICE_STATES[s.state].dot,
                  border: `1.5px solid ${c.ink}`,
                }}
              />
              <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontSize: 14.5, fontWeight: 500 }}>{s.name}</span>
                <span
                  style={{ fontFamily: f.mono, fontSize: 11.5, color: c.faint }}
                >
                  {s.slug}
                </span>
              </div>
            </div>

            <select
              value={s.state}
              aria-label={`État de ${s.name}`}
              onChange={(e) =>
                call(`/api/admin/services/${s.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ state: e.target.value }),
                })
              }
              style={select}
            >
              {(Object.keys(SERVICE_STATES) as ServiceState[]).map((k) => (
                <option key={k} value={k}>
                  {SERVICE_STATES[k].label}
                </option>
              ))}
            </select>

            <input
              defaultValue={s.uptime ?? ""}
              placeholder="99,9 %"
              aria-label={`Disponibilité de ${s.name}`}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v !== (s.uptime ?? "")) {
                  call(`/api/admin/services/${s.id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ uptime: v || null }),
                  });
                }
              }}
              style={{ ...field, padding: "6px 10px", fontSize: 13 }}
            />

            <HButton
              onClick={() => {
                if (!window.confirm(`Supprimer le service « ${s.name} » ?`)) return;
                call(`/api/admin/services/${s.id}`, { method: "DELETE" });
              }}
              style={{
                padding: "5px 11px",
                fontSize: 12.5,
                background: "transparent",
                border: `1.5px solid ${line(0.4)}`,
                borderRadius: 8,
                cursor: "pointer",
                color: c.muted,
              }}
              hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
            >
              Supprimer
            </HButton>
          </div>
        ))}

        <div
          style={{
            display: "flex",
            gap: 10,
            padding: "14px 20px",
            background: c.sand,
          }}
        >
          <input
            value={newService.name}
            onChange={(e) =>
              setNewService((p) => ({ ...p, name: e.target.value }))
            }
            placeholder="Nouveau service — par exemple « Application web »"
            aria-label="Nom du nouveau service"
            style={{ ...field, flex: 1 }}
          />
          <HButton
            onClick={addService}
            style={{
              flex: "none",
              padding: "9px 16px",
              background: c.accent,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 600,
              cursor: busy ? "wait" : "pointer",
            }}
            hover={{ background: c.accentHover }}
          >
            Ajouter
          </HButton>
        </div>
      </div>

      {/* ─── Ouvrir un incident ───────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: "20px 22px",
          background: c.blush,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
          boxShadow: `4px 4px 0 ${c.ink}`,
        }}
      >
        <span style={{ fontFamily: f.serif, fontSize: 20 }}>
          Déclarer un incident
        </span>
        <div style={{ display: "flex", gap: 10 }}>
          <input
            value={draft.title}
            onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
            placeholder="Réponses ralenties en réflexion approfondie"
            aria-label="Titre de l'incident"
            style={{ ...field, flex: 1, background: c.card }}
          />
          <select
            value={draft.severity}
            aria-label="Gravité"
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                severity: e.target.value as IncidentSeverity,
              }))
            }
            style={{ ...select, background: c.card, flex: "none" }}
          >
            {(Object.keys(INCIDENT_SEVERITIES) as IncidentSeverity[]).map((k) => (
              <option key={k} value={k}>
                {INCIDENT_SEVERITIES[k].label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          value={draft.body}
          onChange={(e) => setDraft((p) => ({ ...p, body: e.target.value }))}
          rows={3}
          placeholder="Première communication : ce que vous constatez, et ce que vous faites."
          aria-label="Première communication"
          style={{
            ...field,
            background: c.card,
            lineHeight: 1.6,
            resize: "vertical",
          }}
        />
        <HButton
          onClick={openIncident}
          style={{
            alignSelf: "flex-start",
            padding: "9px 18px",
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "wait" : "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          Publier l&apos;incident
        </HButton>
      </div>

      {/* ─── Incidents ────────────────────────────────────────────────── */}
      {incidents.length === 0 ? (
        <p style={{ margin: 0, fontSize: 14, color: c.faint }}>
          Aucun incident déclaré.
        </p>
      ) : null}

      {incidents.map((i) => (
        <div
          key={i.id}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: "20px 22px",
            background: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 16,
            opacity: i.isPublic ? 1 : 0.6,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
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
              }}
            >
              {INCIDENT_SEVERITIES[i.severity].label}
            </span>
            <span style={{ fontFamily: f.serif, fontSize: 20, flex: 1 }}>
              {i.title}
            </span>
            <span style={{ fontFamily: f.mono, fontSize: 12, color: c.faint }}>
              {i.startedAt}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <select
              value={i.status}
              aria-label="Statut de l'incident"
              onChange={(e) =>
                call(`/api/admin/incidents/${i.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ status: e.target.value }),
                })
              }
              style={select}
            >
              {(Object.keys(INCIDENT_STATUSES) as IncidentStatus[]).map((k) => (
                <option key={k} value={k}>
                  {INCIDENT_STATUSES[k]}
                </option>
              ))}
            </select>

            <HButton
              onClick={() =>
                call(`/api/admin/incidents/${i.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ isPublic: !i.isPublic }),
                })
              }
              style={{
                padding: "6px 12px",
                fontSize: 13,
                background: i.isPublic ? c.card : c.clay,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 9,
                cursor: "pointer",
                color: c.ink,
              }}
              hover={{ background: c.blush }}
            >
              {i.isPublic ? "Visible" : "Masqué"}
            </HButton>

            <div style={{ flex: 1 }} />

            <HButton
              onClick={() => {
                if (!window.confirm(`Supprimer l'incident « ${i.title} » ?`)) return;
                call(`/api/admin/incidents/${i.id}`, { method: "DELETE" });
              }}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                background: "transparent",
                border: `1.5px solid ${line(0.4)}`,
                borderRadius: 9,
                cursor: "pointer",
                color: c.muted,
              }}
              hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
            >
              Supprimer
            </HButton>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              paddingTop: 8,
              borderTop: `1.5px solid ${line(0.18)}`,
            }}
          >
            {i.updates.map((u) => (
              <div key={u.id} style={{ display: "flex", gap: 14, fontSize: 14 }}>
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 12.5,
                    color: c.faint,
                    flex: "none",
                    minWidth: 96,
                  }}
                >
                  {u.postedAt}
                </span>
                <span style={{ textWrap: "pretty" }}>{u.body}</span>
              </div>
            ))}
            {i.updates.length === 0 ? (
              <span style={{ fontSize: 13.5, color: c.faint }}>
                Aucune communication pour l&apos;instant.
              </span>
            ) : null}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <input
              value={reply[i.id] ?? ""}
              onChange={(e) =>
                setReply((prev) => ({ ...prev, [i.id]: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  postUpdate(i.id);
                }
              }}
              placeholder="Ajouter une communication…"
              aria-label="Nouvelle communication"
              style={{ ...field, flex: 1 }}
            />
            <HButton
              onClick={() => postUpdate(i.id)}
              style={{
                flex: "none",
                padding: "9px 15px",
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                color: c.ink,
              }}
              hover={{ background: c.blush }}
            >
              Publier
            </HButton>
          </div>
        </div>
      ))}
    </div>
  );
}
