"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTextes } from "@/components/ui/Langue";
import { T_SITE } from "@/lib/textes/site";
import { c, f, line } from "@/lib/theme";

/**
 * PinBot à l'œuvre, rejoué en boucle sur l'accueil.
 *
 * Une vidéo aurait montré la même chose, mais pesé lourd, vieilli au
 * premier changement d'interface et ignoré `prefers-reduced-motion`. Ici,
 * c'est l'interface elle-même, dessinée avec les jetons du site : une tâche
 * confiée, la prise de main pour se connecter, l'accord avant d'agir, le
 * résultat. Mouvement réduit : la scène finale, immobile, dit la même chose.
 *
 * La messagerie est fictive (mail.exemple.ch) : montrer une vraie marque
 * laisserait croire à un partenariat.
 */

type Etape = {
  /** Une ligne s'ajoute au journal d'activité (son texte est dans T_SITE.demo). */
  activite?: true;
  /** Ce que montre l'écran de l'ordinateur. */
  ecran: "vide" | "connexion" | "boite" | "triee";
  carte?: "main" | "accord";
  resultat?: boolean;
  duree: number;
};

const ETAPES: Etape[] = [
  { ecran: "vide", duree: 1400 },
  { activite: true, ecran: "connexion", duree: 1300 },
  { ecran: "connexion", carte: "main", duree: 2400 },
  { activite: true, ecran: "boite", duree: 1800 },
  { activite: true, ecran: "triee", duree: 1700 },
  { ecran: "triee", carte: "accord", duree: 2400 },
  { activite: true, ecran: "triee", resultat: true, duree: 4200 },
];

const DOUX = [0.22, 0.61, 0.36, 1] as const;

/** La lettre d'information du lot : la seule que PinBot archive. */
const ARCHIVEE = 2;


export function DemoPinBot() {
  const sobre = useReducedMotion();
  const t = useTextes(T_SITE).demo;
  const [i, setI] = useState(0);
  const [tour, setTour] = useState(0);

  useEffect(() => {
    if (sobre) return;
    const t = setTimeout(() => {
      if (i + 1 < ETAPES.length) setI(i + 1);
      else {
        setI(0);
        setTour((n) => n + 1);
      }
    }, ETAPES[i].duree);
    return () => clearTimeout(t);
  }, [i, sobre]);

  const n = sobre ? ETAPES.length - 1 : i;
  const etape = ETAPES[n];
  const faites = ETAPES.slice(0, n + 1).filter((e) => e.activite).length;
  const enTravail = !etape.resultat;

  return (
    <div
      aria-label={t.etiquette}
      role="img"
      style={{
        border: `1px solid ${c.edge}`,
        borderRadius: 20,
        background: c.sand,
        boxShadow: c.ombre,
        overflow: "hidden",
      }}
    >
      {/* L'en-tête de PinBot, comme dans l'application. */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: `1px solid ${c.edge}` }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>PinBot</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: c.faint }}>
          {enTravail ? <span className="pinbot-pouls" style={{ width: 7, height: 7, borderRadius: "50%", background: c.signature }} /> : null}
          {etape.carte === "main" ? t.attendMain : etape.carte === "accord" ? t.attendAccord : enTravail ? t.auTravail : t.termine}
        </span>
      </div>

      <div key={tour} style={{ display: "flex", flexWrap: "wrap" }}>
        {/* Le fil */}
        {/* Hauteur fixe : la démo tourne en boucle au milieu de l'accueil, et
            chaque carte qui grandissait la colonne faisait sauter la page. */}
        <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12, padding: 18, height: 380 }}>
          <Bulle>{t.demande}</Bulle>
          {/* Les cartes se succèdent l'une sur l'autre, dans une place réservée. */}
          <div style={{ position: "relative", height: 160, flex: "none" }}>
          <AnimatePresence initial={false}>
            {etape.carte ? (
              <Apparition key={etape.carte} sobre={sobre}>
                <div style={{ padding: "12px 14px", border: `1px solid ${c.signature}`, borderRadius: 14, background: c.card }}>
                  <div style={{ fontSize: 11.5, letterSpacing: "0.06em", textTransform: "uppercase", color: c.signature, fontWeight: 600 }}>
                    {etape.carte === "main" ? t.besoinDeVous : t.votreAccord}
                  </div>
                  <div style={{ marginTop: 6, fontSize: 14 }}>
                    {etape.carte === "main" ? t.connectezVous : t.archiverQuestion}
                  </div>
                  <BoutonPresse sobre={sobre} libelle={etape.carte === "main" ? t.continuer : t.autoriser} />
                </div>
              </Apparition>
            ) : null}
            {etape.resultat ? (
              <Apparition key="resultat" sobre={sobre}>
                <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>
                  {t.resultatAvant}<strong>{t.resultatGras}</strong>{t.resultatApres}
                </div>
              </Apparition>
            ) : null}
          </AnimatePresence>
          </div>
          {/* Toutes les lignes sont là dès le départ, invisibles : le journal
              qui s'allonge ne pousse plus rien. */}
          <ul style={{ margin: "auto 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
            {t.activites.map((a, k) => (
              <motion.li
                key={`${tour}-${a}`}
                initial={false}
                animate={k < faites ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
                transition={{ duration: sobre ? 0 : 0.3, ease: DOUX }}
                style={{ display: "flex", gap: 8, fontSize: 13, color: c.muted }}
              >
                <span aria-hidden style={{ color: c.faint }}>→</span>
                {a}
              </motion.li>
            ))}
          </ul>
        </div>

        {/* L'écran de l'ordinateur */}
        <div style={{ flex: "1 1 320px", minWidth: 0, padding: 18, borderLeft: `1px solid ${c.edge}` }}>
          <div style={{ borderRadius: 12, overflow: "hidden", border: `1px solid ${c.edge}`, background: "#F4F3F0", color: "#1C1C1B", height: 294 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", background: "#E6E4E0", fontSize: 11.5, color: "#55534F" }}>
              <span style={{ display: "flex", gap: 4 }}>
                {[0, 1, 2].map((k) => <span key={k} style={{ width: 8, height: 8, borderRadius: "50%", background: "#C9C6C0" }} />)}
              </span>
              <span style={{ flex: 1, marginLeft: 6, padding: "3px 8px", borderRadius: 6, background: "#F4F3F0" }}>
                {etape.ecran === "vide" ? "about:blank" : "mail.exemple.ch"}
              </span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={etape.ecran === "triee" ? "boite" : etape.ecran}
                initial={sobre ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ padding: 14 }}
              >
                {etape.ecran === "vide" ? null : etape.ecran === "connexion" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 220, margin: "26px auto 0" }}>
                    <div style={{ fontWeight: 600, fontSize: 15, textAlign: "center" }}>{t.connexion}</div>
                    <div style={{ height: 30, borderRadius: 6, border: "1px solid #D6D3CD", background: "#fff" }} />
                    <div style={{ height: 30, borderRadius: 6, border: "1px solid #D6D3CD", background: "#fff" }} />
                    <div style={{ height: 30, borderRadius: 6, background: "#2D2C2A" }} />
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {t.mails.map((m, k) => (
                      <div key={m.de} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 8px", borderRadius: 6, background: "#fff", fontSize: 12 }}>
                        <span style={{ width: 92, flex: "none", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.de}</span>
                        <span style={{ flex: 1, minWidth: 0, color: "#55534F", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.objet}</span>
                        <AnimatePresence>
                          {etape.ecran === "triee" ? (
                            <motion.span
                              initial={sobre ? false : { opacity: 0, scale: 0.8 }}
                              animate={{ opacity: k === ARCHIVEE && !etape.resultat ? 0.45 : 1, scale: 1 }}
                              transition={{ duration: 0.25, delay: sobre ? 0 : k * 0.12 }}
                              style={{ flex: "none", padding: "2px 7px", borderRadius: 99, fontSize: 10.5, fontWeight: 600, background: k === ARCHIVEE ? "#E6E4E0" : "#FBE4DA", color: k === ARCHIVEE ? "#77746E" : "#A4431F" }}
                            >
                              {m.etiquette}
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function Bulle({ children }: { children: ReactNode }) {
  return (
    <div style={{ alignSelf: "flex-end", maxWidth: "85%", padding: "9px 13px", borderRadius: 14, background: c.blush, fontSize: 14 }}>
      {children}
    </div>
  );
}

function Apparition({ children, sobre }: { children: ReactNode; sobre: boolean | null }) {
  return (
    <motion.div
      style={{ position: "absolute", top: 0, left: 0, right: 0 }}
      initial={sobre ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.3, ease: DOUX }}
    >
      {children}
    </motion.div>
  );
}

/** Le bouton s'enfonce une fois, comme sous un clic : la main est rendue. */
function BoutonPresse({ libelle, sobre }: { libelle: string; sobre: boolean | null }) {
  return (
    <motion.span
      initial={false}
      animate={sobre ? undefined : { scale: [1, 1, 0.94, 1], boxShadow: ["0 0 0 0 rgba(0,0,0,0)", "0 0 0 0 rgba(0,0,0,0)", `0 0 0 4px ${line(0.12)}`, "0 0 0 0 rgba(0,0,0,0)"] }}
      transition={{ duration: 1.6, times: [0, 0.6, 0.75, 1], ease: "easeInOut" }}
      style={{ display: "inline-block", marginTop: 10, padding: "6px 14px", borderRadius: 999, background: c.signature, color: c.card, fontSize: 13, fontWeight: 600 }}
    >
      {libelle}
    </motion.span>
  );
}

/** Le titre d'appel de la section, avec son mot en italique. */
export function TitreDemo({ style }: { style: React.CSSProperties }) {
  const t = useTextes(T_SITE).accueil;
  return (
    <h2 style={{ ...style, fontFamily: f.affiche }}>
      {t.pinbotTitreAvant}<em style={{ fontStyle: "italic" }}>{t.pinbotTitreMot}</em>{t.pinbotTitreApres}
    </h2>
  );
}
