"use client";

import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

export type ConnectedApplication = {
  id: string;
  name: string;
  scopes: string[];
  connectedAt: string;
  lastUsedAt: string | null;
};

export function ApplicationsConnectees({ initial }: { initial: ConnectedApplication[] }) {
  const [applications, setApplications] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  async function revoke(application: ConnectedApplication) {
    if (!window.confirm(`Retirer l'accès de ${application.name} ?`)) return;
    setBusy(application.id);
    try {
      const response = await fetch(`/api/oauth/authorizations/${application.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        window.alert(body?.error ?? "Impossible de retirer cet accès.");
        return;
      }
      setApplications((current) => current.filter((item) => item.id !== application.id));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ margin: 0, fontFamily: f.serif, fontSize: 32, fontWeight: 500 }}>Applications connectées</h1>
        <p style={{ margin: "6px 0 0", color: c.muted }}>Applications autorisées à utiliser certaines fonctions de votre compte PinAI.</p>
      </div>
      {applications.length === 0 ? (
        <div style={{ padding: 22, border: `2px solid ${c.ink}`, borderRadius: 16, background: c.card }}>
          <strong>Aucune application connectée</strong>
          <p style={{ margin: "5px 0 0", color: c.muted }}>Lorsque vous connecterez PinCode, il apparaîtra ici.</p>
        </div>
      ) : applications.map((application) => (
        <div key={application.id} style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 18, padding: 20, border: `2px solid ${c.ink}`, borderRadius: 16, background: c.card }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ fontSize: 16 }}>{application.name}</strong>
            <div style={{ marginTop: 4, color: c.faint, fontSize: 12.5 }}>Connectée le {application.connectedAt}{application.lastUsedAt ? ` · utilisée ${application.lastUsedAt}` : " · jamais utilisée"}</div>
            <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>{application.scopes.map((scope) => <span key={scope} style={{ padding: "2px 7px", border: `1px solid ${line(0.3)}`, borderRadius: 99, background: c.sand, fontSize: 11.5 }}>{scope}</span>)}</div>
          </div>
          <HButton disabled={busy === application.id} onClick={() => void revoke(application)} style={{ padding: "8px 13px", border: `1.5px solid ${c.red}`, borderRadius: 9, background: c.redBg, color: c.ink, cursor: "pointer" }} hover={{ background: "#E9BCB0" }}>{busy === application.id ? "Retrait…" : "Retirer l'accès"}</HButton>
        </div>
      ))}
    </div>
  );
}
