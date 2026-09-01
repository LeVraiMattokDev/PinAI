"use client";

import { useState } from "react";
import { c, line } from "@/lib/theme";

const field = {
  padding: "12px 13px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 10,
  fontSize: 15,
  color: c.ink,
  outline: "none",
  width: "100%",
} as const;

export function ForgotForm() {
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
        setError(detail?.error ?? "La demande a échoué. Réessayez.");
        return;
      }
      if (detail?.mailConfigured === false) {
        setWarning(
          "L'envoi d'e-mails n'est pas configuré sur ce serveur : aucun message ne partira."
        );
      }
      setDone(true);
    } catch {
      setError("Le serveur n'a pas répondu.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
          Si un compte existe avec cette adresse, un lien vient d&apos;y être
          envoyé. Il est valable une heure.
        </p>
        <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>
          Pensez à regarder vos courriers indésirables.
        </p>
        {warning ? (
          <p
            style={{
              margin: 0,
              padding: "10px 12px",
              background: c.amberBg,
              border: `1.5px solid ${line(0.4)}`,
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
          Adresse e-mail
        </label>
        <input
          id="forgot-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.ch"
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
          border: `2px solid ${c.ink}`,
          borderRadius: 11,
          boxShadow: `3px 3px 0 ${c.ink}`,
          fontWeight: 600,
          fontSize: 15,
          cursor: busy ? "wait" : "pointer",
        }}
      >
        {busy ? "Un instant…" : "Envoyer le lien"}
      </button>
    </form>
  );
}
