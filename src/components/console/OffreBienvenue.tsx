"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_CONSOLE } from "@/lib/textes/console";
import { c, f, line } from "@/lib/theme";

/**
 * La fenêtre qui offre les premiers crédits.
 *
 * Elle n'est rendue que si le serveur a déjà établi que l'offre est ouverte et
 * que ce compte ne l'a pas prise : aucune décision n'est laissée au navigateur,
 * qui se contente de la montrer et de la réclamer.
 *
 * Fermer sans réclamer ne consomme rien — l'offre reviendra à la prochaine
 * visite. C'est volontaire : quelqu'un qui ferme par réflexe ne doit pas
 * perdre ce qu'on voulait lui donner.
 */
export function OffreBienvenue({
  titre,
  texte,
  bouton,
}: {
  titre: string;
  texte: string;
  bouton: string;
}) {
  const router = useRouter();
  const t = useTextes(T_CONSOLE).offre;
  const [ouverte, setOuverte] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  if (!ouverte) return null;

  async function reclamer() {
    if (envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const res = await fetch("/api/credits/offre", { method: "POST" });
      if (!res.ok) {
        setErreur(t.echec);
        setEnvoi(false);
        return;
      }
      setOuverte(false);
      // Le solde est rendu par le serveur : on le relit plutôt que de le
      // deviner côté navigateur.
      router.refresh();
    } catch (cause) {
      console.error("offre de crédits", cause);
      setErreur(t.echecReseau);
      setEnvoi(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offre-titre"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(0,0,0,0.6)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          padding: "26px 28px",
          background: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 18,
          boxShadow: c.ombre,
        }}
      >
        <h2
          id="offre-titre"
          style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 28, lineHeight: 1.2 }}
        >
          {titre}
        </h2>
        {texte ? (
          <p style={{ margin: "12px 0 0", color: c.muted, fontSize: 16, textWrap: "pretty" }}>
            {texte}
          </p>
        ) : null}

        {erreur ? (
          <p role="alert" style={{ margin: "12px 0 0", color: c.red, fontSize: 14.5 }}>
            {erreur}
          </p>
        ) : null}

        <div style={{ display: "flex", gap: 10, marginTop: 22, flexWrap: "wrap" }}>
          <HButton
            type="button"
            disabled={envoi}
            onClick={() => void reclamer()}
            style={{
              padding: "12px 22px",
              background: c.accentDeep,
              color: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 12,
              boxShadow: c.ombre,
              fontWeight: 600,
              cursor: envoi ? "wait" : "pointer",
            }}
            hover={{ background: c.accentHover, color: c.card }}
          >
            {envoi ? t.instant : bouton}
          </HButton>
          <HButton
            type="button"
            onClick={() => setOuverte(false)}
            style={{
              padding: "12px 18px",
              background: "transparent",
              border: `1px solid ${line(0.35)}`,
              borderRadius: 12,
              color: c.muted,
            }}
            hover={{ background: c.sand }}
          >
            {t.plusTard}
          </HButton>
        </div>
      </div>
    </div>
  );
}
