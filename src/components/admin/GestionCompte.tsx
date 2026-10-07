"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

type Donnees = {
  compte: {
    email: string;
    planId: string | null;
    planJusqua: string | null;
    forfaitEffectif: string | null;
    viaEquipe: string | null;
    abonnementStripe: string | null;
    motDePasse: boolean;
    doubleAuth: boolean;
    emailConfirme: boolean;
    appareils: number;
  };
  forfaits: { id: string; name: string; isPublic: boolean }[];
  ordinateur: {
    heuresMois: number;
    minutesRestantes: number;
    etat: string;
    derniereActivite: string | null;
    ajustements: { minutes: number; raison: string | null; createdAt: string }[];
  };
  pinbot: {
    actif: boolean;
    taches: { id: string; statut: string; declencheur: string; tours: number; erreur: string | null; createdAt: string; fin: string | null }[];
    routines: { id: string; nom: string; active: boolean; prochaineExecution: string | null }[];
  };
};

const EN_COURS = ["en_file", "en_cours", "attend_accord", "attend_reponse", "attend_reprise"];
const jour = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" }) : "—");
const duree = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;

/**
 * Le panneau « Gérer » d'un compte dans la console : forfait et échéance,
 * heures d'ordinateur, PinBot, sécurité. Chaque action écrit tout de suite
 * et recharge le panneau ; les gestes irréversibles demandent confirmation.
 */
export function GestionCompte({ userId, onFermer, onModifie }: { userId: string; onFermer: () => void; onModifie: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [planId, setPlanId] = useState("");
  const [jusqua, setJusqua] = useState("");
  const [heures, setHeures] = useState("");
  const [raison, setRaison] = useState("");

  const charger = useCallback(async () => {
    const r = await fetch(`/api/admin/users/${userId}/gestion`, { cache: "no-store" });
    const corps = await r.json().catch(() => null);
    if (!r.ok) {
      setErreur(corps?.error ?? "Chargement impossible.");
      return;
    }
    setD(corps);
    setPlanId(corps.compte.planId ?? "");
    setJusqua(corps.compte.planJusqua ? corps.compte.planJusqua.slice(0, 10) : "");
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => void charger(), 0);
    return () => clearTimeout(t);
  }, [charger]);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [onFermer]);

  async function agir(corps: Record<string, unknown>, confirmation?: string) {
    if (confirmation && !window.confirm(confirmation)) return;
    setOccupe(true);
    setErreur(null);
    setInfo(null);
    try {
      const r = await fetch(`/api/admin/users/${userId}/gestion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const rep = await r.json().catch(() => null);
      if (!r.ok) throw new Error(rep?.error ?? "L'action a échoué.");
      setInfo(rep?.avertissement ?? "C'est fait.");
      await charger();
      onModifie();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'action a échoué.");
    } finally {
      setOccupe(false);
    }
  }

  const champ = { padding: "8px 10px", background: c.sand, border: `1px solid ${c.edge}`, borderRadius: 8, color: c.ink, fontSize: 13.5 } as const;
  const bouton = (danger = false) =>
    ({ padding: "8px 13px", borderRadius: 8, border: `1px solid ${danger ? c.red : c.edge}`, background: "transparent", color: danger ? c.red : c.ink, fontSize: 13, fontWeight: 600, cursor: occupe ? "wait" : "pointer" }) as const;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Gérer le compte" onClick={onFermer} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.55)", display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(560px, 100vw)", height: "100%", overflowY: "auto", background: c.paper, borderLeft: `1px solid ${c.edge}`, padding: "22px 22px 40px", display: "flex", flexDirection: "column", gap: 16, fontFamily: f.sans, color: c.ink }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, color: c.faint, textTransform: "uppercase", letterSpacing: "0.08em" }}>Gérer le compte</div>
            <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>{d?.compte.email ?? "…"}</div>
          </div>
          <button type="button" onClick={onFermer} aria-label="Fermer" style={{ ...bouton(), padding: "6px 10px" }}>✕</button>
        </div>

        {erreur ? <p role="alert" style={{ margin: 0, padding: "9px 12px", background: c.redBg, border: `1px solid ${c.red}`, borderRadius: 9, fontSize: 13.5 }}>{erreur}</p> : null}
        {info ? <p role="status" style={{ margin: 0, padding: "9px 12px", background: c.greenBg, borderRadius: 9, fontSize: 13.5, color: c.greenText }}>{info}</p> : null}

        {!d ? null : (
          <>
            <Bloc titre="Forfait">
              <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>
                Appliqué : <strong style={{ color: c.ink }}>{d.compte.forfaitEffectif ?? "aucun"}</strong>
                {d.compte.viaEquipe ? ` (par l'équipe ${d.compte.viaEquipe})` : ""}
                {d.compte.planJusqua ? ` · jusqu'au ${jour(d.compte.planJusqua)}` : ""}
                {d.compte.abonnementStripe ? ` · Stripe : ${d.compte.abonnementStripe}` : ""}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select value={planId} onChange={(e) => setPlanId(e.target.value)} aria-label="Forfait" style={champ}>
                  {d.forfaits.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}{p.isPublic ? "" : " (privé)"}</option>
                  ))}
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: c.muted }}>
                  jusqu&apos;au
                  <input type="date" value={jusqua} onChange={(e) => setJusqua(e.target.value)} style={champ} />
                </label>
                <HButton disabled={occupe || !planId} onClick={() => void agir({ action: "forfait", planId, jusqua: jusqua ? new Date(`${jusqua}T00:00:00`).toISOString() : null })} style={bouton()} hover={{ background: c.blush }}>
                  Appliquer
                </HButton>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: c.faint }}>Sans date, le forfait reste. Avec une date, le compte retombe sur le forfait gratuit ce jour-là à minuit.</p>
            </Bloc>

            <Bloc titre="Ordinateur PinBot">
              <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>
                {d.ordinateur.heuresMois > 0 || d.ordinateur.minutesRestantes > 0
                  ? <>Reste <strong style={{ color: c.ink }}>{duree(d.ordinateur.minutesRestantes)}</strong> ce mois-ci ({d.ordinateur.heuresMois} h prévues par le forfait) · état : {d.ordinateur.etat}</>
                  : "Le forfait ne comprend pas d'ordinateur."}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input value={heures} onChange={(e) => setHeures(e.target.value)} inputMode="decimal" placeholder="+2 ou -1" aria-label="Heures à ajouter ou retirer" style={{ ...champ, width: 100 }} />
                <input value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="Raison (facultatif)" aria-label="Raison" style={{ ...champ, flex: "1 1 160px" }} />
                <HButton
                  disabled={occupe || !heures.trim()}
                  onClick={() => {
                    const n = Number(heures.replace(",", "."));
                    if (!Number.isFinite(n) || n === 0) return setErreur("Entrez un nombre d'heures, positif ou négatif.");
                    void agir({ action: "heures", heures: n, raison }).then(() => { setHeures(""); setRaison(""); });
                  }}
                  style={bouton()}
                  hover={{ background: c.blush }}
                >
                  Ajuster
                </HButton>
              </div>
              {d.ordinateur.ajustements.length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", fontSize: 12.5, color: c.faint }}>
                  {d.ordinateur.ajustements.map((a, i) => (
                    <li key={i}>{jour(a.createdAt)} · {a.minutes > 0 ? "+" : ""}{(a.minutes / 60).toFixed(1)} h{a.raison ? ` · ${a.raison}` : ""}</li>
                  ))}
                </ul>
              ) : null}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <HButton disabled={occupe || d.ordinateur.etat !== "allume"} onClick={() => void agir({ action: "eteindre" })} style={bouton()} hover={{ background: c.blush }}>Éteindre</HButton>
                <HButton disabled={occupe || d.ordinateur.etat === "absent"} onClick={() => void agir({ action: "reinitialiser" }, "Réinitialiser l'ordinateur efface son dossier et ses connexions enregistrées. Continuer ?")} style={bouton(true)} hover={{ background: c.redBg }}>Réinitialiser</HButton>
              </div>
            </Bloc>

            <Bloc titre="PinBot">
              {!d.pinbot.actif ? (
                <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>Ce compte n&apos;a jamais ouvert PinBot.</p>
              ) : (
                <>
                  <div style={{ fontSize: 12, color: c.faint }}>Tâches récentes (le contenu n&apos;est pas montré)</div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                    {d.pinbot.taches.length === 0 ? <li style={{ fontSize: 13, color: c.faint }}>Aucune.</li> : null}
                    {d.pinbot.taches.map((t) => (
                      <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, padding: "7px 10px", border: `1px solid ${line(0.08)}`, borderRadius: 8 }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ color: EN_COURS.includes(t.statut) ? c.signature : c.ink }}>{t.statut}</strong>
                          <span style={{ color: c.faint }}> · {t.declencheur} · {jour(t.createdAt)} · {t.tours} tours</span>
                          {t.erreur ? <span style={{ display: "block", color: c.red, fontSize: 12 }}>{t.erreur.slice(0, 160)}</span> : null}
                        </span>
                        {EN_COURS.includes(t.statut) ? (
                          <HButton disabled={occupe} onClick={() => void agir({ action: "arreterTache", tacheId: t.id })} style={bouton()} hover={{ background: c.blush }}>Arrêter</HButton>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <div style={{ fontSize: 12, color: c.faint }}>Routines</div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", fontSize: 13 }}>
                    {d.pinbot.routines.length === 0 ? <li style={{ color: c.faint }}>Aucune.</li> : null}
                    {d.pinbot.routines.map((r) => (
                      <li key={r.id}>{r.nom} <span style={{ color: c.faint }}>· {r.active ? `prochaine : ${jour(r.prochaineExecution)}` : "en pause"}</span></li>
                    ))}
                  </ul>
                </>
              )}
            </Bloc>

            <Bloc titre="Sécurité">
              <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>
                {d.compte.motDePasse ? "Mot de passe" : "Google seulement"} · double authentification {d.compte.doubleAuth ? "active" : "inactive"} · adresse {d.compte.emailConfirme ? "confirmée" : "non confirmée"} · {d.compte.appareils} appareil(s) connecté(s)
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <HButton disabled={occupe || !d.compte.doubleAuth} onClick={() => void agir({ action: "desactiver2fa" }, "Retirer la double authentification de ce compte ? À ne faire qu'après avoir vérifié l'identité de la personne.")} style={bouton(true)} hover={{ background: c.redBg }}>Retirer la 2FA</HButton>
                <HButton disabled={occupe || d.compte.appareils === 0} onClick={() => void agir({ action: "deconnecter" }, "Déconnecter ce compte de tous ses appareils ?")} style={bouton()} hover={{ background: c.blush }}>Déconnecter partout</HButton>
                <HButton disabled={occupe || d.compte.emailConfirme} onClick={() => void agir({ action: "renvoyerConfirmation" })} style={bouton()} hover={{ background: c.blush }}>Renvoyer la confirmation</HButton>
              </div>
            </Bloc>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10, padding: "14px 16px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 12 }}>
      <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{titre}</h3>
      {children}
    </section>
  );
}
