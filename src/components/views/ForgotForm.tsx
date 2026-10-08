"use client";

import { useState } from "react";
import { c, line } from "@/lib/theme";
import { useTextes } from "@/components/ui/Langue";
import { T_ACCES } from "@/lib/textes/acces";

const field = {
  padding: "12px 13px",
  background: c.paper,
  border: `1px solid ${c.edge}`,
  borderRadius: 10,
  fontSize: 15,
  color: c.ink,
  width: "100%",
} as const;

export function ForgotForm() {
  const t = useTextes(T_ACCES);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        setError(detail?.error ?? t.oublieEchec);
        return;
      }
      if (detail?.mailConfigured === false) {
        setWarning(t.mailNonConfigure);
      }
      setDone(true);
    } catch {
      setError(t.serveurMuet);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
          {t.lienEnvoye}
        </p>
        <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>
          {t.indesirables}
        </p>
        {warning ? (
          <p
            style={{
              margin: 0,
              padding: "10px 12px",
              background: c.amberBg,
              border: `1px solid ${line(0.4)}`,
              borderRadius: 10,
              fontSize: 13.5,
            }}
          >
            {warning}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        <label style={{ fontSize: 13, fontWeight: 600 }} htmlFor="forgot-email">
          {t.adresseEmail}
        </label>
        <input
          id="forgot-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.emailPlaceholder}
          autoComplete="email"
          style={field}
        />
      </div>

      {error ? (
        <p
          style={{
            margin: 0,
            padding: "10px 12px",
            background: c.redBg,
            border: `1.5px solid ${c.red}`,
            borderRadius: 10,
            fontSize: 14,
          }}
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        style={{
          padding: "13px 18px",
          background: busy ? c.accentHover : c.accent,
          color: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 11,
          boxShadow: c.ombre,
          fontWeight: 600,
          fontSize: 15,
          cursor: busy ? "wait" : "pointer",
        }}
      >
        {busy ? t.unInstant : t.envoyerLien}
      </button>
    </form>
  );
}
