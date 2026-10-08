"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton, HLink } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import type { EtatDemande } from "@/lib/etudiant-etat";
import { compresserImage } from "@/lib/image-navigateur";
import { REMISE_VALIDITE_MOIS } from "@/lib/remise";
import { T_TARIFS } from "@/lib/textes/tarifs";
import { c, f, line } from "@/lib/theme";

/**
 * L'encadré du tarif étudiant, et ses cinq états.
 *
 * La remise ne se coche pas : elle se demande. L'encadré raconte donc où en
 * est le demandeur — rien déposé, en attente, accordé, arrivé à échéance,
 * refusé — plutôt que de proposer une case qui ne donnerait rien à la plupart.
 *
 * Les bornes de l'offre sont écrites en dur, sous le texte de la console :
 * quels forfaits, quelle périodicité, combien de temps. Ce sont des règles,
 * pas de l'argumentaire — les laisser à un champ éditable, c'est prendre le
 * risque qu'une page promette ce que la caisse refuse.
 *
 * Le formulaire ne demande que ce qui sert à trancher : l'établissement, une
 * ligne libre, et la photo de la carte.
 */

export type { EtatDemande };

export type OffrePublique = {
  actif: boolean;
  remise: number;
  titre: string;
  texte: string;
  bouton: string;
  note: string;
};

export function EncadreEtudiant({
  offre,
  etat,
  motif,
  fin,
  forfaits,
  connecte,
  applique,
  onBascule,
}: {
  offre: OffrePublique;
  etat: EtatDemande;
  /** Motif du refus, écrit par l'administrateur. */
  motif: string | null;
  /** Échéance du droit, déjà mise en forme. Nulle si rien n'est accordé. */
  fin: string | null;
  /** Noms des forfaits qui portent l'offre, dans l'ordre de la page. */
  forfaits: string[];
  connecte: boolean;
  /** Les prix affichés portent-ils la remise en ce moment ? */
  applique: boolean;
  onBascule: (valeur: boolean) => void;
}) {
  const router = useRouter();
  const t = useTextes(T_TARIFS).etudiant;
  const [ouvert, setOuvert] = useState(false);
  const [etablissement, setEtablissement] = useState("");
  const [justification, setJustification] = useState("");
  const [carte, setCarte] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  /**
   * La photo est réduite ici, dans le navigateur : ce qui traverse le réseau
   * est déjà petit, et la machine de l'association n'a pas à redimensionner
   * les photos de tout le monde. Une carte n'a pas besoin d'être en 4000 px
   * pour qu'on y lise un nom.
   */
  const lireCarte = async (fichier: File | undefined) => {
    if (!fichier) return;
    if (!fichier.type.startsWith("image/")) {
      setErreur(t.photoSeulement);
      return;
    }
    setLecture(true);
    setErreur(null);
    try {
      setCarte(await compresserImage(fichier, 1400));
    } catch {
      setErreur(t.imageIlisible);
    } finally {
      setLecture(false);
    }
  };

  /*
   * Les bornes de l'offre, en deux phrases.
   *
   * Elles nomment les forfaits plutôt que de dire « certains forfaits » :
   * quelqu'un qui lit l'encadré doit savoir tout de suite si l'offre le
   * concerne, sans parcourir les cartes une à une pour en déduire lesquelles
   * portent la remise.
   */
  const bornes = t.bornes(forfaits, REMISE_VALIDITE_MOIS);

  const envoyer = async () => {
    if (etablissement.trim().length < 2) {
      setErreur(t.ecoleManquante);
      return;
    }
    if (!carte) {
      setErreur(t.carteManquante);
      return;
    }
    setBusy(true);
    setErreur(null);
    try {
      const res = await fetch("/api/etudiant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          etablissement: etablissement.trim(),
          justification: justification.trim() || undefined,
          carte,
        }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        setErreur(detail?.error ?? t.envoiEchoue);
        return;
      }
      setOuvert(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={encadre}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
        {/* Un plancher plutôt que `min-width: 0` : sur un téléphone, la
            colonne de texte pousse le bouton à la ligne au lieu de se laisser
            écraser à côté de lui. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            flex: 1,
            minWidth: 220,
          }}
        >
          <span style={{ fontFamily: f.titre, fontSize: 23 }}>
            {offre.titre}
          </span>
          <span style={{ fontSize: 17, textWrap: "pretty" }}>
            {offre.texte.replace("{remise}", String(offre.remise))}
          </span>
          <span style={mention}>{bornes}</span>

          {/* Une fois le formulaire ouvert, la mention passe à côté du bouton
              d'envoi : la répéter deux fois dans le même encadré donnait
              l'impression d'un bégaiement. */}
          {(etat === "aucune" || etat === "EXPIREE") &&
          offre.note &&
          !ouvert ? (
            <span style={mention}>{offre.note}</span>
          ) : null}

          {etat === "EN_ATTENTE" ? (
            <span style={mention}>{t.enAttente}</span>
          ) : null}

          {etat === "REFUSEE" ? (
            <span style={mention}>{t.refusee(motif)}</span>
          ) : null}

          {etat === "EXPIREE" ? (
            <span style={mention}>{t.expiree(fin, REMISE_VALIDITE_MOIS)}</span>
          ) : null}

          {etat === "ACCEPTEE" && fin ? (
            <span style={mention}>{t.acceptee(fin)}</span>
          ) : null}
        </div>

        <div style={{ flex: "none" }}>
          {/* ─── Rien de déposé, un refus, une échéance : on (re)demande ─ */}
          {etat === "aucune" || etat === "REFUSEE" || etat === "EXPIREE" ? (
            connecte ? (
              <HButton
                onClick={() => setOuvert((v) => !v)}
                style={{ ...bouton, background: ouvert ? c.card : c.accentDeep, color: ouvert ? c.ink : c.card }}
                hover={{ background: ouvert ? c.sand : c.accentHover }}
              >
                {ouvert
                  ? t.annuler
                  : etat === "REFUSEE"
                    ? t.refaire
                    : etat === "EXPIREE"
                      ? t.renouveler
                      : offre.bouton}
              </HButton>
            ) : (
              <HLink
                href="/connexion?next=/tarifs"
                style={{ ...bouton, display: "inline-block" }}
                hover={{ background: c.accentHover }}
              >
                {t.seConnecter}
              </HLink>
            )
          ) : null}

          {/* ─── En attente : rien à faire, et on le dit ──────────────── */}
          {etat === "EN_ATTENTE" ? (
            <span style={{ ...pastille, background: c.amberBg }}>
              {t.pastilleAttente}
            </span>
          ) : null}

          {/* ─── Accordé : la bascule d'origine ───────────────────────── */}
          {etat === "ACCEPTEE" ? (
            <HButton
              onClick={() => onBascule(!applique)}
              aria-pressed={applique}
              style={{
                ...bouton,
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: applique ? c.accentDeep : c.card,
                color: applique ? c.card : c.ink,
              }}
              hover={{ background: applique ? c.accentHover : c.sand }}
            >
              <span
                style={{
                  width: 15,
                  height: 15,
                  flex: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: applique ? c.card : "transparent",
                  border: `1px solid ${applique ? c.card : c.edge}`,
                  borderRadius: 4,
                  color: c.accentDeep,
                  fontSize: 12.5,
                  lineHeight: 1,
                }}
              >
                {applique ? "✓" : ""}
              </span>
              {/* Une fois accordé, le libellé de la console ne convient plus :
                  il dit « demander », alors qu'il ne reste qu'à appliquer. */}
              {t.tarifEtudiant}
            </HButton>
          ) : null}
        </div>
      </div>

      {/* ─── Le formulaire ──────────────────────────────────────────────── */}
      {ouvert ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            paddingTop: 16,
            borderTop: `1px solid ${line(0.25)}`,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 14.5, fontWeight: 600 }}>
              {t.ecole}
            </span>
            <input
              value={etablissement}
              onChange={(e) => setEtablissement(e.target.value)}
              maxLength={160}
              placeholder={t.ecoleExemple}
              style={champ}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 14.5, fontWeight: 600 }}>
              {t.ajout}
            </span>
            <textarea
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder={t.ajoutExemple}
              style={{ ...champ, resize: "vertical", lineHeight: 1.5 }}
            />
          </label>

          {/* ─── La photo de la carte ─────────────────────────────────── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 14.5, fontWeight: 600 }}>
              {t.photo}
            </span>
            <span style={mention}>{t.photoNote}</span>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              <label
                style={{
                  ...bouton,
                  background: c.card,
                  color: c.ink,
                  border: `1px solid ${c.edge}`,
                  padding: "8px 14px",
                  fontSize: 15,
                }}
              >
                {lecture
                  ? t.lecture
                  : carte
                    ? t.changerPhoto
                    : t.choisirPhoto}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    void lireCarte(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>

              {carte ? (
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={carte}
                    alt={t.carteJointe}
                    style={{
                      height: 54,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 8,
                      background: c.card,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setCarte(null)}
                    style={{
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      fontSize: 14,
                      color: c.muted,
                      textDecoration: "underline",
                    }}
                  >
                    {t.retirer}
                  </button>
                </span>
              ) : null}
            </div>
          </div>

          {erreur ? (
            <p
              style={{
                margin: 0,
                padding: "10px 13px",
                background: c.redBg,
                border: `1.5px solid ${c.red}`,
                borderRadius: 10,
                fontSize: 15,
              }}
            >
              {erreur}
            </p>
          ) : null}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <HButton
              onClick={() => void envoyer()}
              disabled={busy}
              style={{
                ...bouton,
                cursor: busy ? "wait" : "pointer",
                opacity: busy ? 0.6 : 1,
              }}
              hover={{ background: c.accentHover }}
            >
              {busy ? t.envoi : t.envoyer}
            </HButton>
            <span style={{ ...mention, flex: 1, minWidth: 200 }}>
              {offre.note}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const encadre = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 14,
  padding: "20px 24px",
  background: c.blush,
  border: `1px solid ${c.edge}`,
  borderRadius: 16,
  boxShadow: c.ombre,
};

const mention = {
  fontSize: 14,
  color: c.muted,
  textWrap: "pretty" as const,
};

const bouton = {
  padding: "10px 16px",
  background: c.accentDeep,
  color: c.card,
  border: `1px solid ${c.edge}`,
  borderRadius: 11,
  cursor: "pointer",
  fontSize: 16,
  fontWeight: 600,
  textDecoration: "none",
};

const pastille = {
  display: "inline-block",
  padding: "9px 15px",
  border: `1px solid ${c.edge}`,
  borderRadius: 11,
  fontSize: 16,
  fontWeight: 600,
  color: c.ink,
};

const champ = {
  width: "100%",
  padding: "9px 12px",
  background: c.card,
  border: `1px solid ${c.edge}`,
  borderRadius: 9,
  fontSize: 16,
  fontFamily: f.sans,
  color: c.ink,
} as const;
