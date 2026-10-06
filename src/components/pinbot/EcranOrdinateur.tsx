"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { Menu } from "@/components/ui/Menu";
import { c, f } from "@/lib/theme";

/**
 * L'onglet Ordinateur du panneau PinBot : l'écran du bot en direct, la prise
 * en main, et le dossier de travail.
 *
 * L'écran vient de la passerelle, dans une iframe dont l'adresse porte un
 * jeton signé. En lecture seule, on regarde le bot travailler ; en main, on
 * tape soi-même — un mot de passe, un code, un captcha — puis on rend la
 * main, ce qui relance la tâche qui l'attendait.
 */

type Etat = {
  disponible: boolean;
  etat: "arrete" | "demarrage" | "allume";
  minutesRestantes: number;
  controleJusqua: string | null;
  ecran: string | null;
};

type Fichier = { nom: string; dossier: boolean; taille: number; date: string };

const taille = (o: number) =>
  o < 1024 ? `${o} o` : o < 1024 * 1024 ? `${(o / 1024).toFixed(0)} Ko` : `${(o / 1024 / 1024).toFixed(1)} Mo`;

const duree = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;

async function appeler(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const corps = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(corps.error ?? "La demande a échoué.");
  return corps;
}

const bouton = {
  padding: "8px 14px",
  borderRadius: 999,
  border: `1px solid ${c.edge}`,
  background: "transparent",
  color: c.ink,
  fontSize: 13.5,
  cursor: "pointer",
} as const;

const boutonPlein = { ...bouton, border: "none", background: c.accentDeep, color: c.card, fontWeight: 600 } as const;

export function EcranOrdinateur({ inclus, attendReprise }: { inclus: boolean; attendReprise: boolean }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [reste, setReste] = useState<string>("");
  // Chaque relecture de l'état apporte un jeton neuf : l'iframe ne doit pas
  // se recharger pour autant. On garde la première adresse de chaque mode, et
  // on ne la remplace que si l'écran signale une déconnexion.
  const [affiche, setAffiche] = useState<{ cle: string; url: string } | null>(null);
  const [deconnexions, setDeconnexions] = useState(0);

  const recharger = useCallback(async () => {
    try {
      setEtat(await appeler("/api/pinbot/ordinateur"));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "État indisponible.");
    }
  }, []);

  useEffect(() => {
    if (!inclus) return;
    const t0 = setTimeout(() => void recharger(), 0);
    const t = setInterval(() => void recharger(), 15_000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [inclus, recharger]);

  // La page d'écran prévient quand le websocket tombe (jeton échu, ordinateur
  // redémarré) : on repart alors sur l'adresse la plus récente.
  useEffect(() => {
    let derniere = 0;
    const ecoute = (e: MessageEvent) => {
      // Une fois toutes les cinq secondes au plus : un écran refusé ne doit
      // pas se recharger en boucle.
      if (e.data?.pinbotEcran !== "deconnecte" || Date.now() - derniere < 5_000) return;
      derniere = Date.now();
      setDeconnexions((n) => n + 1);
    };
    window.addEventListener("message", ecoute);
    return () => window.removeEventListener("message", ecoute);
  }, []);

  // Compte à rebours de la prise en main : rendue d'office à l'échéance.
  useEffect(() => {
    if (!etat?.controleJusqua) return;
    const fin = new Date(etat.controleJusqua).getTime();
    const tic = () => {
      const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
      setReste(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
      if (s === 0) void recharger();
    };
    tic();
    const t = setInterval(tic, 1000);
    return () => clearInterval(t);
  }, [etat?.controleJusqua, recharger]);

  const agir = async (action: "allumer" | "eteindre" | "prendre" | "rendre") => {
    setOccupe(true);
    setErreur(null);
    try {
      setEtat(
        await appeler("/api/pinbot/ordinateur", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        })
      );
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setOccupe(false);
    }
  };

  if (!inclus) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14, color: c.muted }}>
        <p style={{ margin: 0 }}>
          Votre forfait inclut le bot, mais pas d&apos;heures d&apos;ordinateur. Avec un ordinateur, le
          bot navigue, remplit des formulaires, lance des commandes et vous rend des fichiers.
        </p>
        <Link href="/tarifs" style={{ color: c.ink, textDecoration: "underline" }}>
          Voir les forfaits
        </Link>
      </div>
    );
  }
  if (!etat) return <p style={{ margin: 0, fontSize: 14, color: c.faint }}>Chargement…</p>;
  if (!etat.disponible) {
    return <p style={{ margin: 0, fontSize: 14, color: c.muted }}>L&apos;ordinateur de PinBot n&apos;est pas encore installé sur ce serveur.</p>;
  }

  const enMain = Boolean(etat.controleJusqua);
  const cle = `${enMain ? "controle" : "vue"}-${deconnexions}`;
  if (etat.ecran && affiche?.cle !== cle) setAffiche({ cle, url: etat.ecran });
  if (!etat.ecran && affiche) setAffiche(null);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {attendReprise && !enMain ? (
        <div role="status" style={{ padding: "10px 12px", border: `1px solid ${c.amber}`, borderRadius: 12, fontSize: 13.5 }}>
          Le bot attend que vous preniez la main : faites ce qu&apos;il demande sur l&apos;écran, puis rendez-la.
        </div>
      ) : null}

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ flex: 1, fontSize: 13, color: c.faint }}>
          {etat.etat === "allume" ? (enMain ? `Vous avez la main${reste ? ` · ${reste}` : ""}` : "Allumé") : etat.etat === "demarrage" ? "Démarrage…" : "Éteint"}
          {" · "}
          {duree(etat.minutesRestantes)} restantes cette semaine
        </span>
        {etat.etat !== "allume" ? (
          <HButton onClick={() => void agir("allumer")} disabled={occupe || etat.minutesRestantes <= 0} style={boutonPlein} hover={{ background: c.accentHover }}>
            {occupe ? "Démarrage…" : "Allumer"}
          </HButton>
        ) : enMain ? (
          <HButton onClick={() => void agir("rendre")} disabled={occupe} style={boutonPlein} hover={{ background: c.accentHover }}>
            Rendre la main
          </HButton>
        ) : (
          <HButton onClick={() => void agir("prendre")} disabled={occupe} style={bouton} hover={{ background: c.blush }}>
            Prendre la main
          </HButton>
        )}
        {etat.etat === "allume" ? (
          <Menu
            etiquette="Plus d'actions sur l'ordinateur"
            alignement="droite"
            largeur={190}
            declencheur="⋯"
            styleBouton={{ ...bouton, width: 34, height: 34, padding: 0 }}
            entrees={[{ libelle: "Éteindre maintenant", onSelect: () => void agir("eteindre") }]}
          />
        ) : null}
      </div>

      {erreur ? <div role="alert" style={{ fontSize: 13.5, color: c.red }}>{erreur}</div> : null}

      {etat.ecran ? (
        <div style={{ position: "relative", aspectRatio: "1280 / 800", borderRadius: 12, overflow: "hidden", border: `1px solid ${enMain ? c.ink : c.edge}`, background: "#0e0e0d" }}>
          <iframe
            key={affiche?.cle}
            src={affiche?.url ?? etat.ecran}
            title={enMain ? "Écran de l'ordinateur, vous avez la main" : "Écran de l'ordinateur, en lecture seule"}
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
      ) : etat.etat === "allume" ? (
        <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>L&apos;écran se prépare…</p>
      ) : (
        <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>
          L&apos;ordinateur s&apos;allume tout seul quand le bot en a besoin, et s&apos;éteint après dix minutes sans activité. Le dossier et les connexions du navigateur sont conservés.
        </p>
      )}

      {etat.etat === "allume" ? <Dossier /> : null}
    </div>
  );
}

function Dossier() {
  const [chemin, setChemin] = useState("");
  const [fichiers, setFichiers] = useState<Fichier[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [depot, setDepot] = useState(false);
  const entree = useRef<HTMLInputElement>(null);

  const charger = useCallback(async (dossier: string) => {
    setErreur(null);
    try {
      const r = await appeler(`/api/pinbot/fichiers?chemin=${encodeURIComponent(dossier)}`);
      setFichiers(r.fichiers);
      setChemin(dossier);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Dossier illisible.");
    }
  }, []);

  useEffect(() => {
    const t0 = setTimeout(() => void charger(""), 0);
    return () => clearTimeout(t0);
  }, [charger]);

  const deposer = async (fichier: File) => {
    setDepot(true);
    setErreur(null);
    const donnees = new FormData();
    donnees.set("fichier", fichier);
    donnees.set("chemin", chemin);
    try {
      await appeler("/api/pinbot/fichiers", { method: "POST", body: donnees });
      await charger(chemin);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Dépôt impossible.");
    } finally {
      setDepot(false);
    }
  };

  const parties = chemin.split("/").filter(Boolean);
  return (
    <section aria-label="Dossier de travail" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: c.faint, flexWrap: "wrap" }}>
        <button type="button" onClick={() => void charger("")} style={{ border: "none", background: "transparent", color: c.muted, cursor: "pointer", padding: 0 }}>
          Dossier
        </button>
        {parties.map((p, i) => (
          <span key={i} style={{ display: "contents" }}>
            <span aria-hidden>/</span>
            <button
              type="button"
              onClick={() => void charger(parties.slice(0, i + 1).join("/"))}
              style={{ border: "none", background: "transparent", color: c.muted, cursor: "pointer", padding: 0 }}
            >
              {p}
            </button>
          </span>
        ))}
        <span style={{ flex: 1 }} />
        <input
          ref={entree}
          type="file"
          hidden
          onChange={(e) => {
            const fichier = e.target.files?.[0];
            if (fichier) void deposer(fichier);
            e.target.value = "";
          }}
        />
        <HButton onClick={() => entree.current?.click()} disabled={depot} style={{ ...bouton, padding: "5px 11px", fontSize: 12.5 }} hover={{ background: c.blush }}>
          {depot ? "Dépôt…" : "Déposer un fichier"}
        </HButton>
      </div>
      {erreur ? <div role="alert" style={{ fontSize: 13, color: c.red }}>{erreur}</div> : null}
      {fichiers && fichiers.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: c.faint }}>Dossier vide.</p> : null}
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 1 }}>
        {fichiers?.map((fi) => {
          const cible = [chemin, fi.nom].filter(Boolean).join("/");
          return (
            <li key={fi.nom}>
              {fi.dossier ? (
                <button
                  type="button"
                  className="menu-entree"
                  onClick={() => void charger(cible)}
                  style={{ display: "flex", gap: 10, width: "100%", padding: "7px 8px", border: "none", borderRadius: 8, background: "transparent", color: c.ink, fontSize: 13.5, textAlign: "left", cursor: "pointer" }}
                >
                  <span aria-hidden>▸</span>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fi.nom}</span>
                </button>
              ) : (
                <a
                  className="menu-entree"
                  href={`/api/pinbot/fichiers/telecharger?chemin=${encodeURIComponent(cible)}`}
                  download={fi.nom}
                  style={{ display: "flex", gap: 10, padding: "7px 8px", borderRadius: 8, color: c.ink, fontSize: 13.5 }}
                >
                  <span aria-hidden style={{ color: c.faint }}>↓</span>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fi.nom}</span>
                  <span style={{ fontFamily: f.mono, fontSize: 12, color: c.faint }}>{taille(fi.taille)}</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
