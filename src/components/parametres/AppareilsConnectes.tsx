"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_APPAREILS } from "@/lib/textes/parametres";
import { c, f, line } from "@/lib/theme";

/**
 * Là où le compte est ouvert, et de quoi le refermer.
 *
 * La maquette annonçait « 3 sessions actives » sans rien derrière. Une
 * session de PinAI est un jeton signé : le serveur n'en tenait pas la liste,
 * et personne ne pouvait donc fermer celle restée sur un ordinateur prêté.
 * Chaque ligne se ferme d'un bouton, et le jeton correspondant est refusé au
 * prochain appel.
 */

export type AppareilAffiche = {
  id: string;
  label: string;
  ip: string | null;
  vu: string;
  depuis: string;
  courant: boolean;
};

export function AppareilsConnectes({
  appareils,
}: {
  appareils: AppareilAffiche[];
}) {
  const router = useRouter();
  const t = useTextes(T_APPAREILS);
  const [busy, setBusy] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const autres = appareils.filter((a) => !a.courant).length;

  const fermer = async (appareil: AppareilAffiche) => {
    if (
      appareil.courant &&
      !window.confirm(t.confirmerCourant)
    ) {
      return;
    }

    setBusy(appareil.id);
    setErreur(null);
    try {
      const res = await fetch(`/api/sessions/${appareil.id}`, {
        method: "DELETE",
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        setErreur(detail?.error ?? t.echec);
        return;
      }
      if (detail?.cetAppareil) {
        await signOut({ callbackUrl: "/" });
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const fermerLesAutres = async () => {
    if (
      !window.confirm(t.confirmerAutres(autres))
    ) {
      return;
    }
    setBusy("autres");
    setErreur(null);
    try {
      const res = await fetch("/api/sessions", { method: "DELETE" });
      if (!res.ok) {
        setErreur(t.echecAutres);
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: c.card,
        border: `1px solid ${c.edge}`,
        borderRadius: 16,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "14px 20px",
          borderBottom: `1px solid ${c.edge}`,
          background: c.sand,
        }}
      >
        <span style={{ fontFamily: f.titre, fontSize: 19 }}>
          {t.titre}
        </span>
        <span style={{ fontFamily: f.mono, fontSize: 12, color: c.muted }}>
          {appareils.length}
        </span>
      </div>

      {appareils.map((a) => (
        <div
          key={a.id}
          className="param-ligne"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "14px 20px",
            borderBottom: `1px solid ${line(0.14)}`,
            opacity: busy === a.id ? 0.5 : 1,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minWidth: 0,
              lineHeight: 1.4,
            }}
          >
            <span style={{ fontSize: 14.5, fontWeight: 500 }}>
              {a.label}
              {a.courant ? (
                <span
                  style={{
                    marginLeft: 8,
                    padding: "1px 8px",
                    fontSize: 11,
                    fontWeight: 600,
                    background: c.blush,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 99,
                  }}
                >
                  {t.cetAppareil}
                </span>
              ) : null}
            </span>
            <span style={{ fontSize: 12.5, color: c.faint }}>
              {a.vu} · {t.connecte(a.depuis)}
              {a.ip ? ` · ${a.ip}` : ""}
            </span>
          </div>

          <HButton
            onClick={() => void fermer(a)}
            disabled={busy !== null}
            style={{
              flex: "none",
              padding: "6px 12px",
              fontSize: 13,
              background: c.card,
              border: `1px solid ${line(0.4)}`,
              borderRadius: 9,
              cursor: "pointer",
              color: c.muted,
            }}
            hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
          >
            {a.courant ? t.seDeconnecter : t.fermer}
          </HButton>
        </div>
      ))}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "14px 20px",
        }}
      >
        <span
          // L'erreur remplace le texte d'aide au même endroit, sans rien qui
          // signale le changement : `role="alert"` la fait annoncer.
          role={erreur ? "alert" : undefined}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 13,
            color: erreur ? c.red : c.muted,
            textWrap: "pretty",
          }}
        >
          {erreur ??
            (autres > 0
              ? t.inconnu
              : t.seul)}
        </span>
        {autres > 0 ? (
          <HButton
            onClick={() => void fermerLesAutres()}
            disabled={busy !== null}
            style={{
              flex: "none",
              padding: "7px 13px",
              fontSize: 13,
              background: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 9,
              cursor: "pointer",
              color: c.ink,
            }}
            hover={{ background: c.blush }}
          >
            {t.fermerAutres}
          </HButton>
        ) : null}
      </div>
    </div>
  );
}
