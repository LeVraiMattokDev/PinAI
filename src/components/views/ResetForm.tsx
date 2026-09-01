"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { c } from "@/lib/theme";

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

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        setError(detail?.error ?? "La réinitialisation a échoué.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/connexion"), 2500);
    } catch {
      setError("Le serveur n'a pas répondu.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
        Ce lien est incomplet.{" "}
        <Link href="/mot-de-passe-oublie" style={{ color: c.accent }}>
          Demandez-en un nouveau
        </Link>
        .
      </p>
    );
  }

  if (done) {
    return (
      <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
        Mot de passe modifié. Vous allez être redirigé vers la connexion.
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        <label style={{ fontSize: 13, fontWeight: 600 }} htmlFor="new-password">
          Nouveau mot de passe
        </label>
        <input
          id="new-password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••••"
          autoComplete="new-password"
          style={field}
        />
        <span style={{ fontSize: 12.5, color: c.faint }}>
          Huit caractères minimum.
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        <label
          style={{ fontSize: 13, fontWeight: 600 }}
          htmlFor="confirm-password"
        >
          Confirmation
        </label>
        <input
          id="confirm-password"
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="••••••••••"
          autoComplete="new-password"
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
        {busy ? "Un instant…" : "Changer mon mot de passe"}
      </button>
    </form>
  );
}
