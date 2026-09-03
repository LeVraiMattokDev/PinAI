"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton, HLink } from "@/components/ui/interactive";
import type { EtatDemande } from "@/lib/etudiant-etat";
import { compresserImage } from "@/lib/image-navigateur";
import { REMISE_VALIDITE_MOIS } from "@/lib/remise";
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
      setErreur("Envoyez une photo : JPEG ou PNG.");
      return;
    }
    setLecture(true);
    setErreur(null);
    try {
      setCarte(await compresserImage(fichier, 1400));
    } catch {
      setErreur("Cette image n'a pas pu être lue.");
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
  const bornes = `${
    forfaits.length > 0
      ? `Sur ${enumeration(forfaits)}`
      : "Sur les forfaits d'entrée de gamme"
  }, au tarif mensuel, et pour ${REMISE_VALIDITE_MOIS} mois. Elle ne se cumule pas avec la réduction du paiement à l'année : c'est l'une ou l'autre, à votre choix.`;

  const envoyer = async () => {
    if (etablissement.trim().length < 2) {
      setErreur("Indiquez votre école ou votre université.");
      return;
    }
    if (!carte) {
      setErreur("Joignez une photo de votre carte d'étudiant.");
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
        setErreur(detail?.error ?? "La demande n'a pas pu être envoyée.");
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
          <span style={{ fontFamily: f.serif, fontSize: 21 }}>
            {offre.titre}
          </span>
          <span style={{ fontSize: 15, textWrap: "pretty" }}>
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
            <span style={mention}>
              Votre demande est en cours d&apos;examen. Vous recevrez un
              e-mail dès qu&apos;elle sera tranchée ; la remise s&apos;applique
              ensuite au moment de souscrire.
            </span>
          ) : null}

          {etat === "REFUSEE" ? (
            <span style={mention}>
              Votre demande n&apos;a pas été retenue
              {motif ? ` : ${motif}` : "."} Vous pouvez en déposer une
              nouvelle.
            </span>
          ) : null}

          {etat === "EXPIREE" ? (
            <span style={mention}>
              Votre tarif étudiant est arrivé à échéance
              {fin ? ` le ${fin}` : ""}, et vos abonnements en cours sont
              repassés au plein tarif. Déposez une carte à jour pour le
              rouvrir {REMISE_VALIDITE_MOIS} mois de plus.
            </span>
          ) : null}

          {etat === "ACCEPTEE" && fin ? (
            <span style={mention}>
              Accordé jusqu&apos;au {fin}. Nous vous redemanderons une carte à
              jour à cette date.
            </span>
          ) : null}
        </div>

        <div style={{ flex: "none" }}>
          {/* ─── Rien de déposé, un refus, une échéance : on (re)demande ─ */}
          {etat === "aucune" || etat === "REFUSEE" || etat === "EXPIREE" ? (
            connecte ? (
              <HButton
                onClick={() => setOuvert((v) => !v)}
                style={{ ...bouton, background: ouvert ? c.card : c.accent, color: ouvert ? c.ink : c.card }}
                hover={{ background: ouvert ? c.sand : c.accentHover }}
              >
                {ouvert
                  ? "Annuler"
                  : etat === "REFUSEE"
                    ? "Refaire une demande"
                    : etat === "EXPIREE"
                      ? "Renouveler le tarif étudiant"
                      : offre.bouton}
              </HButton>
            ) : (
              <HLink
                href="/connexion?next=/tarifs"
                style={{ ...bouton, display: "inline-block" }}
                hover={{ background: c.accentHover }}
              >
                Se connecter pour demander
              </HLink>
            )
          ) : null}

          {/* ─── En attente : rien à faire, et on le dit ──────────────── */}
          {etat === "EN_ATTENTE" ? (
            <span style={{ ...pastille, background: c.amberBg }}>
              Demande en attente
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
                background: applique ? c.accent : c.card,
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
                  border: `1.5px solid ${applique ? c.card : c.ink}`,
                  borderRadius: 4,
                  color: c.accent,
                  fontSize: 11,
                  lineHeight: 1,
                }}
              >
                {applique ? "✓" : ""}
              </span>
              {/* Une fois accordé, le libellé de la console ne convient plus :
                  il dit « demander », alors qu'il ne reste qu'à appliquer. */}
              Tarif étudiant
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
            borderTop: `1.5px solid ${line(0.25)}`,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              Votre école ou université
            </span>
            <input
              value={etablissement}
              onChange={(e) => setEtablissement(e.target.value)}
              maxLength={160}
              placeholder="HES-SO Valais-Wallis, informatique de gestion"
              style={champ}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              Quelque chose à ajouter ? (facultatif)
            </span>
            <textarea
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="Adresse universitaire, année d'études, numéro de matricule…"
              style={{ ...champ, resize: "vertical", lineHeight: 1.5 }}
            />
          </label>

          {/* ─── La photo de la carte ─────────────────────────────────── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              Photo de votre carte d&apos;étudiant
            </span>
            <span style={mention}>
              Le nom et l&apos;année doivent être lisibles. Elle n&apos;est
              visible que des administrateurs, et elle est effacée dès que
              votre demande est tranchée.
            </span>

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
                  border: `1.5px solid ${c.ink}`,
                  padding: "8px 14px",
                  fontSize: 13.5,
                }}
              >
                {lecture
                  ? "Lecture…"
                  : carte
                    ? "Changer la photo"
                    : "Choisir une photo"}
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
                    alt="Carte d'étudiant jointe"
                    style={{
                      height: 54,
                      border: `1.5px solid ${c.ink}`,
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
                      fontSize: 12.5,
                      color: c.muted,
                      textDecoration: "underline",
                    }}
                  >
                    Retirer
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
                fontSize: 13.5,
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
              {busy ? "Envoi…" : "Envoyer la demande"}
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

/** « Lite et Pro », « Lite, Pro et Studio » — une liste qui se lit. */
function enumeration(noms: string[]): string {
  if (noms.length <= 1) return noms[0] ?? "";
  return `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`;
}

const encadre = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 14,
  padding: "20px 24px",
  background: c.blush,
  border: `2px solid ${c.ink}`,
  borderRadius: 16,
  boxShadow: `4px 4px 0 ${c.ink}`,
};

const mention = {
  fontSize: 12.5,
  color: c.muted,
  textWrap: "pretty" as const,
};

const bouton = {
  padding: "10px 16px",
  background: c.accent,
  color: c.card,
  border: `2px solid ${c.ink}`,
  borderRadius: 11,
  cursor: "pointer",
  fontSize: 14,
  fontWeight: 600,
  textDecoration: "none",
};

const pastille = {
  display: "inline-block",
  padding: "9px 15px",
  border: `2px solid ${c.ink}`,
  borderRadius: 11,
  fontSize: 14,
  fontWeight: 600,
  color: c.ink,
};

const champ = {
  width: "100%",
  padding: "9px 12px",
  background: c.card,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  fontFamily: f.sans,
  color: c.ink,
  outline: "none",
} as const;
