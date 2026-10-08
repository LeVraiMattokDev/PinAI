"use client";

import Link from "next/link";
import { useTextes } from "@/components/ui/Langue";
import { T_FIL } from "@/lib/textes/fil";
import { Mascotte } from "@/components/ui/Mascotte";
import { c, f } from "@/lib/theme";

/**
 * Avertissement de consommation, montré une fois par seuil et par semaine.
 *
 * Il n'y a jamais de nombre ici : l'utilisateur voit un pourcentage, comme
 * partout ailleurs dans l'application.
 *
 * Le franchissement se constate sur le pourcentage de la semaine, qui n'est
 * recalculé qu'après une réponse. La popup arrive donc juste après le message
 * qui a fait passer le seuil, au moment où l'information sert encore.
 */
export function AlerteQuota({
  seuil,
  pourcentage,
  renouvellement,
  onFermer,
}: {
  seuil: 80 | 95;
  pourcentage: number;
  renouvellement: string;
  onFermer: () => void;
}) {
  const serre = seuil === 95;
  const t = useTextes(T_FIL).alerte;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerte-quota-titre"
      onClick={onFermer}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(0, 0, 0, 0.6)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 400,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: "24px 26px",
          background: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 18,
          boxShadow: c.ombre,
          fontFamily: f.sans,
          color: c.ink,
        }}
      >
        {/* Il reprend son souffle, tasse en main : le budget s'épuise,
            rien n'est cassé. */}
        <Mascotte pose="souffle" taille={72} />
        <h2
          id="alerte-quota-titre"
          style={{
            margin: 0,
            fontFamily: f.titre,
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.2,
          }}
        >
          {serre ? t.serre : t.approche}
        </h2>

        <div
          style={{
            height: 8,
            background: c.clay,
            border: `1px solid ${c.edge}`,
            borderRadius: 999,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${Math.min(pourcentage, 100)}%`,
              background: serre ? c.red : c.accent,
            }}
          />
        </div>

        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, textWrap: "pretty" }}>
          {t.etat(pourcentage)}{" "}
          {serre ? t.arret(renouvellement) : t.remise(renouvellement)}
        </p>

        <div style={{ display: "flex", gap: 10, marginTop: 2 }}>
          <Link
            href="/tarifs"
            style={{
              flex: 1,
              textAlign: "center",
              padding: "9px 14px",
              background: c.accentDeep,
              color: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            {t.voirForfaits}
          </Link>
          <button
            type="button"
            onClick={onFermer}
            style={{
              flex: "none",
              padding: "9px 16px",
              background: c.card,
              color: c.ink,
              border: `1px solid ${c.edge}`,
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 600,
              fontFamily: f.sans,
              cursor: "pointer",
            }}
          >
            {t.continuer}
          </button>
        </div>
      </div>
    </div>
  );
}
