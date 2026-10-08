"use client";

import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_APPLICATIONS } from "@/lib/textes/parametres";
import { c, f, line } from "@/lib/theme";

export type ConnectedApplication = {
  id: string;
  name: string;
  scopes: string[];
  connectedAt: string;
  lastUsedAt: string | null;
};

export function ApplicationsConnectees({ initial }: { initial: ConnectedApplication[] }) {
  const t = useTextes(T_APPLICATIONS);
  const [applications, setApplications] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function revoke(application: ConnectedApplication) {
    if (!window.confirm(t.confirmer(application.name))) return;
    setBusy(application.id);
    setErreur(null);
    try {
      const response = await fetch(`/api/oauth/authorizations/${application.id}`, { method: "DELETE" });
      if (!response.ok) {
        // Passait par `window.alert` : boîte bloquante, non stylable et hors
        // charte, là où tout le reste de l'app affiche une bannière.
        const body = await response.json().catch(() => null);
        setErreur(body?.error ?? t.echecReessayer(application.name));
        return;
      }
      setApplications((current) => current.filter((item) => item.id !== application.id));
    } catch (cause) {
      console.error("applications connectées: retrait", cause);
      setErreur(t.echecConnexion(application.name));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ margin: 0, fontFamily: f.titre, fontSize: 32, fontWeight: 500 }}>{t.titre}</h1>
        <p style={{ margin: "6px 0 0", color: c.muted }}>{t.intro}</p>
      </div>
      {erreur ? <p role="alert" style={{ margin: 0, padding: "10px 14px", background: c.redBg, border: `1.5px solid ${c.red}`, borderRadius: 10, color: c.ink, fontSize: 13.5 }}>{erreur}</p> : null}
      {applications.length === 0 ? (
        <div style={{ padding: 22, border: `1px solid ${c.edge}`, borderRadius: 16, background: c.card }}>
          <strong>{t.aucune}</strong>
          <p style={{ margin: "5px 0 0", color: c.muted }}>{t.aucuneTexte}</p>
        </div>
      ) : applications.map((application) => (
        <div key={application.id} style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 18, padding: 20, border: `1px solid ${c.edge}`, borderRadius: 16, background: c.card }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ fontSize: 16 }}>{application.name}</strong>
            <div style={{ marginTop: 4, color: c.faint, fontSize: 12.5 }}>{t.connectee(application.connectedAt)}{application.lastUsedAt ? t.utilisee(application.lastUsedAt) : t.jamais}</div>
            <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>{application.scopes.map((scope) => <span key={scope} style={{ padding: "2px 7px", border: `1px solid ${line(0.3)}`, borderRadius: 99, background: c.sand, fontSize: 11.5 }}>{scope}</span>)}</div>
          </div>
          <HButton disabled={busy === application.id} onClick={() => void revoke(application)} style={{ padding: "8px 13px", border: `1.5px solid ${c.red}`, borderRadius: 9, background: c.redBg, color: c.ink, cursor: "pointer" }} hover={{ background: "#4A231C" }}>{busy === application.id ? t.retrait : t.retirer}</HButton>
        </div>
      ))}
    </div>
  );
}
