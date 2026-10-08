"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { c } from "@/lib/theme";
import { useTextes } from "@/components/ui/Langue";
import { T_ACCES } from "@/lib/textes/acces";

/** Confirme l'adresse dès l'ouverture du lien reçu par e-mail. */
export function VerifyPanel({ token }: { token: string }) {
  const t = useTextes(T_ACCES);
  // Un lien sans jeton est en échec dès le premier rendu : inutile de passer
  // par un effet pour le constater.
  const [state, setState] = useState<"pending" | "ok" | "failed">(
    token ? "pending" : "failed"
  );
  const [error, setError] = useState<string | null>(
    token ? null : t.lienIncomplet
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
          setError(detail?.error ?? t.lienInvalide);
          return;
        }
        setState("ok");
      } catch {
        if (!cancelled) {
          setState("failed");
          setError(t.serveurMuet);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, t]);

  if (state === "pending") {
    return (
      <p style={{ margin: 0, fontSize: 15, color: c.muted }}>
        {t.verifEnCours}
      </p>
    );
  }

  if (state === "ok") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ margin: 0, fontSize: 15, textWrap: "pretty" }}>
          {t.adresseConfirmee}
        </p>
        <Link
          href="/chat"
          style={{
            textAlign: "center",
            padding: "12px 18px",
            background: c.accentDeep,
            color: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 11,
            boxShadow: c.ombre,
            fontWeight: 600,
          }}
        >
          {t.ouvrirPinAI}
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
        {t.nouveauLienParametres}
      </p>
    </div>
  );
}
