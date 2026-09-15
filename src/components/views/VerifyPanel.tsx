"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { c } from "@/lib/theme";

/** Confirme l'adresse dès l'ouverture du lien reçu par e-mail. */
export function VerifyPanel({ token }: { token: string }) {
  // Un lien sans jeton est en échec dès le premier rendu : inutile de passer
  // par un effet pour le constater.
  const [state, setState] = useState<"pending" | "ok" | "failed">(
    token ? "pending" : "failed"
  );
  const [error, setError] = useState<string | null>(
    token ? null : "Ce lien est incomplet."
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const detail = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setState("failed");
          setError(detail?.error ?? "Ce lien est invalide ou a expiré.");
          return;
        }
        setState("ok");
      } catch {
        if (!cancelled) {
          setState("failed");
          setError("Le serveur n'a pas répondu.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state === "pending") {
    return (
      <p style={{ margin: 0, fontSize: 15, color: c.muted }}>
        Vérification en cours…
      </p>
    );
  }

  if (state === "ok") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
          Votre adresse est confirmée. Vous pourrez récupérer votre mot de passe
          en cas d&apos;oubli.
        </p>
        <Link
          href="/chat"
          style={{
            textAlign: "center",
            padding: "12px 18px",
            background: c.accentDeep,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 11,
            boxShadow: `3px 3px 0 ${c.ink}`,
            fontWeight: 600,
          }}
        >
          Ouvrir PinAI
        </Link>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
      <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
        Connectez-vous et demandez un nouveau lien depuis vos paramètres.
      </p>
    </div>
  );
}
