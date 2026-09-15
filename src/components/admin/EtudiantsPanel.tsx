"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { REMISE_VALIDITE_MOIS } from "@/lib/remise";
import { c, f, line } from "@/lib/theme";

/**
 * Les demandes de tarif étudiant, celles qui attendent en tête.
 *
 * Un volet à part plutôt qu'une colonne de plus dans Comptes : ce qu'on vient
 * y faire, c'est vider une file. Chercher les cinq demandes en attente parmi
 * quatre cents comptes serait un travail d'archiviste.
 */

export type AdminDemande = {
  id: string;
  statut: "EN_ATTENTE" | "ACCEPTEE" | "REFUSEE";
  etablissement: string;
  justification: string | null;
  motif: string | null;
  /** La photo de la carte est-elle encore là ? */
  carte: boolean;
  depose: string;
  decide: string | null;
  /** Échéance du droit, mise en forme. Nulle si rien n'a été accordé. */
  fin: string | null;
  /** Le droit accordé est arrivé à échéance. */
  expire: boolean;
  compte: { nom: string | null; email: string };
};

const ETIQUETTES = {
  EN_ATTENTE: { texte: "En attente", fond: "#F6E4C4" },
  ACCEPTEE: { texte: "Accordé", fond: "#EDF0E4" },
  REFUSEE: { texte: "Refusé", fond: "#F0CFC5" },
} as const;

/** Un droit éteint ne se lit pas comme un droit en cours. */
const EXPIREE = { texte: "Échu", fond: "#E6E1D8" } as const;

export function EtudiantsPanel({
  demandes,
  remise,
  onError,
}: {
  demandes: AdminDemande[];
  /** Le pourcentage en vigueur, pour dire ce qu'on accorde. */
  remise: number;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const enAttente = demandes.filter((d) => d.statut === "EN_ATTENTE").length;

  async function decider(demande: AdminDemande, accepte: boolean) {
    let motif: string | undefined;
    if (!accepte) {
      const saisi = window.prompt(
        `Refuser la demande de ${demande.compte.email}.\n\nLa raison est envoyée au demandeur : écrivez ce qui manquait, il pourra redéposer.`,
        "",
      );
      if (saisi === null) return;
      motif = saisi.trim() || undefined;
    } else if (
      !window.confirm(
        `Accorder le tarif étudiant à ${demande.compte.email} ?\n\nLa remise de ${remise} % s'appliquera à sa prochaine souscription mensuelle, sur les forfaits ouverts au tarif étudiant, et pour ${REMISE_VALIDITE_MOIS} mois.`,
      )
    ) {
      return;
    }

    setBusy(demande.id);
    onError(null);
    try {
      const res = await fetch(`/api/admin/etudiants/${demande.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepte, motif }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `La décision a échoué (${res.status}).`);
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p style={{ margin: 0, fontSize: 13.5, color: c.muted, maxWidth: "80ch" }}>
        {demandes.length === 0
          ? "Aucune demande pour l'instant."
          : `${enAttente} en attente sur ${demandes.length}. Accorder envoie un e-mail au demandeur et rend la remise de ${remise} % applicable ${REMISE_VALIDITE_MOIS} mois, sur les forfaits ouverts au tarif étudiant et au tarif mensuel ; refuser envoie la raison, et la personne peut redéposer. Passé l'échéance, le droit s'éteint de lui-même et une carte à jour le rouvre. La photo de la carte est effacée dès que la demande est tranchée.`}
      </p>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: c.card,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        {demandes.map((d) => {
          const etiquette = d.expire ? EXPIREE : ETIQUETTES[d.statut];
          return (
            <div
              key={d.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 16,
                padding: "16px 20px",
                borderBottom: `1.5px solid ${line(0.14)}`,
                opacity: busy === d.id ? 0.5 : 1,
              }}
            >
              <div
                className="admin-colonne"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                  flex: 1,
                  minWidth: 0,
                  lineHeight: 1.45,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 500 }}>
                    {d.compte.nom ?? d.compte.email}
                  </span>
                  <span
                    style={{
                      padding: "1px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: etiquette.fond,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                    }}
                  >
                    {etiquette.texte}
                  </span>
                </div>

                <span style={{ fontSize: 13, color: c.muted }}>
                  {d.compte.email}
                </span>
                <span style={{ fontSize: 14 }}>{d.etablissement}</span>
                {d.justification ? (
                  <span
                    style={{ fontSize: 13.5, color: c.muted, textWrap: "pretty" }}
                  >
                    {d.justification}
                  </span>
                ) : null}
                <span style={{ fontSize: 12, color: c.faint }}>
                  Déposée le {d.depose}
                  {d.decide ? ` · tranchée le ${d.decide}` : ""}
                  {d.fin
                    ? `${d.expire ? " · échue le " : " · valable jusqu'au "}${d.fin}`
                    : ""}
                  {d.motif ? ` · motif : ${d.motif}` : ""}
                </span>
              </div>

              {/* La photo à côté du dossier : c'est elle qu'on vient lire,
                  et l'ouvrir dans un onglet évite de deviner sur 90 px. */}
              {d.carte ? (
                <a
                  href={`/api/admin/etudiants/${d.id}/carte`}
                  target="_blank"
                  rel="noreferrer"
                  title="Ouvrir la carte en grand"
                  style={{ flex: "none", lineHeight: 0 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/admin/etudiants/${d.id}/carte`}
                    alt={`Carte d'étudiant de ${d.compte.email}`}
                    style={{
                      width: 120,
                      height: 76,
                      objectFit: "cover",
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 9,
                      background: c.sand,
                    }}
                  />
                </a>
              ) : null}

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flex: "none",
                  flexWrap: "wrap",
                }}
              >
                {d.statut !== "ACCEPTEE" || d.expire ? (
                  <HButton
                    onClick={() => void decider(d, true)}
                    disabled={busy !== null}
                    style={{
                      padding: "6px 12px",
                      fontSize: 13,
                      fontWeight: 600,
                      background: c.accentDeep,
                      color: c.card,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 9,
                      cursor: "pointer",
                    }}
                    hover={{ background: c.accentHover }}
                  >
                    Accorder
                  </HButton>
                ) : null}
                {d.statut !== "REFUSEE" ? (
                  <HButton
                    onClick={() => void decider(d, false)}
                    disabled={busy !== null}
                    style={{
                      padding: "6px 12px",
                      fontSize: 13,
                      background: "transparent",
                      border: `1.5px solid ${line(0.4)}`,
                      borderRadius: 9,
                      cursor: "pointer",
                      color: c.muted,
                    }}
                    hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
                  >
                    Refuser
                  </HButton>
                ) : null}
              </div>
            </div>
          );
        })}

        {demandes.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "20px 22px",
              fontSize: 14,
              color: c.faint,
              textWrap: "pretty",
            }}
          >
            Personne n&apos;a encore demandé le tarif étudiant. L&apos;encadré
            de la page Tarifs s&apos;active et se règle dans{" "}
            <span style={{ fontFamily: f.mono }}>Contenu → Page Tarifs</span>.
          </p>
        ) : null}
      </div>
    </div>
  );
}
