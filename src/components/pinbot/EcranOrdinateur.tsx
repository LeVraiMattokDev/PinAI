"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { createPortal } from "react-dom";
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

export function EcranOrdinateur({
  inclus,
  attendReprise,
  demandeMain = 0,
}: {
  inclus: boolean;
  attendReprise: boolean;
  /** Incrémenté par le fil quand l'utilisateur clique « Prendre la main ». */
  demandeMain?: number;
}) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [reste, setReste] = useState<string>("");
  // Chaque relecture de l'état apporte un jeton neuf : l'iframe ne doit pas
  // se recharger pour autant. On garde la première adresse de chaque mode, et
  // on ne la remplace que si l'écran signale une déconnexion.
  const [affiche, setAffiche] = useState<{ cle: string; url: string } | null>(null);
  const [deconnexions, setDeconnexions] = useState(0);
  const [grand, setGrand] = useState(false);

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

  const agir = useCallback(async (action: "allumer" | "eteindre" | "prendre" | "rendre") => {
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
  }, []);

  // « Prendre la main » cliqué dans le fil : on la prend, et l'écran passe en
  // grand. Différé d'un tour : l'effet ne doit pas modifier l'état lui-même.
  useEffect(() => {
    if (demandeMain === 0) return;
    const t = setTimeout(async () => {
      await agir("prendre");
      setGrand(true);
    }, 0);
    return () => clearTimeout(t);
  }, [demandeMain, agir]);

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
  const statut = `${etat.etat === "allume" ? (enMain ? `Vous avez la main${reste ? ` · ${reste}` : ""}` : "Allumé") : etat.etat === "demarrage" ? "Démarrage…" : "Éteint"} · ${duree(etat.minutesRestantes)} restantes cette semaine`;

  const boutonMain =
    etat.etat !== "allume" ? (
      <HButton onClick={() => void agir("allumer")} disabled={occupe || etat.minutesRestantes <= 0} style={boutonPlein} hover={{ background: c.accentHover }}>
        {occupe ? "Démarrage…" : "Allumer"}
      </HButton>
    ) : enMain ? (
      <HButton
        onClick={async () => {
          await agir("rendre");
          setGrand(false);
        }}
        disabled={occupe}
        style={boutonPlein}
        hover={{ background: c.accentHover }}
      >
        {attendReprise ? "C'est fait, continuer" : "Rendre la main"}
      </HButton>
    ) : (
      <HButton
        onClick={async () => {
          await agir("prendre");
          // Prendre la main, c'est vouloir travailler sur l'écran : il passe
          // en grand de lui-même.
          setGrand(true);
        }}
        disabled={occupe}
        style={bouton}
        hover={{ background: c.blush }}
      >
        Prendre la main
      </HButton>
    );

  const cadre = etat.ecran ? (
    <iframe
      key={affiche?.cle}
      src={affiche?.url ?? etat.ecran}
      title={enMain ? "Écran de l'ordinateur, vous avez la main" : "Écran de l'ordinateur, en lecture seule"}
      // Le clavier va à l'écran dès qu'on prend la main, sans clic de plus.
      ref={(el) => {
        if (el && enMain && grand) el.focus();
      }}
      allow="clipboard-read; clipboard-write; fullscreen"
      style={{ width: "100%", height: "100%", border: 0, display: "block" }}
    />
  ) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {attendReprise && !enMain ? (
        <div role="status" style={{ padding: "10px 12px", border: `1px solid ${c.amber}`, borderRadius: 12, fontSize: 13.5 }}>
          Le bot attend que vous preniez la main : faites ce qu&apos;il demande sur l&apos;écran, puis rendez-la.
        </div>
      ) : null}

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ flex: 1, fontSize: 13, color: c.faint }}>{statut}</span>
        {boutonMain}
        {etat.etat === "allume" ? (
          <Menu
            etiquette="Plus d'actions sur l'ordinateur"
            alignement="droite"
            largeur={190}
            declencheur="⋯"
            styleBouton={{ ...bouton, width: 34, height: 34, padding: 0 }}
            entrees={[
              { libelle: "Agrandir l'écran", onSelect: () => setGrand(true) },
              { separateur: true },
              { libelle: "Éteindre maintenant", onSelect: () => void agir("eteindre") },
            ]}
          />
        ) : null}
      </div>

      {erreur ? <div role="alert" style={{ fontSize: 13.5, color: c.red }}>{erreur}</div> : null}

      {etat.ecran ? (
        grand ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", aspectRatio: "1280 / 800", borderRadius: 12, border: `1px dashed ${c.edge}`, color: c.faint, fontSize: 13.5 }}>
            Écran agrandi
          </div>
        ) : (
          <div style={{ position: "relative", aspectRatio: "1280 / 800", borderRadius: 12, overflow: "hidden", border: `1px solid ${enMain ? c.ink : c.edge}`, background: "#0e0e0d" }}>
            {cadre}
            <button
              type="button"
              onClick={() => setGrand(true)}
              aria-label="Agrandir l'écran"
              title="Agrandir l'écran"
              style={{ position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: 8, border: `1px solid ${c.edge}`, background: "rgba(19,19,18,0.8)", color: c.ink, cursor: "pointer", fontSize: 15, lineHeight: 1 }}
            >
              ⤢
            </button>
          </div>
        )
      ) : etat.etat === "allume" ? (
        <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>L&apos;écran se prépare…</p>
      ) : (
        <p style={{ margin: 0, fontSize: 13.5, color: c.muted }}>
          L&apos;ordinateur s&apos;allume tout seul quand le bot en a besoin, et s&apos;éteint après dix minutes sans activité. Le dossier et les connexions du navigateur sont conservés.
        </p>
      )}

      {grand && etat.ecran
        ? createPortal(
            <EcranAgrandi statut={statut} enMain={enMain} bouton={boutonMain} onFermer={() => setGrand(false)}>
              {cadre}
            </EcranAgrandi>,
            document.body
          )
        : null}

      {etat.etat === "allume" ? <Dossier /> : null}
    </div>
  );
}

/**
 * L'écran en grand, par-dessus la page : assez pour travailler dessus quand
 * on a la main. Il garde les proportions de l'écran distant, prend toute la
 * place qu'il peut, et passe en plein écran d'un clic. Échap le referme —
 * sauf quand le clavier est dans l'écran, où Échap appartient à l'ordinateur.
 */
function EcranAgrandi({
  statut,
  enMain,
  bouton: boutonMain,
  onFermer,
  children,
}: {
  statut: string;
  enMain: boolean;
  bouton: React.ReactNode;
  onFermer: () => void;
  children: React.ReactNode;
}) {
  const sobre = useReducedMotion();
  const racine = useRef<HTMLDivElement>(null);
  const [pleinEcran, setPleinEcran] = useState(false);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) onFermer();
    };
    const plein = () => setPleinEcran(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", touche);
    document.addEventListener("fullscreenchange", plein);
    // La page dessous ne défile plus tant que l'écran est ouvert.
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", touche);
      document.removeEventListener("fullscreenchange", plein);
      document.body.style.overflow = avant;
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [onFermer]);

  return (
    <motion.div
      ref={racine}
      role="dialog"
      aria-modal="true"
      aria-label="Écran de l'ordinateur de PinBot"
      initial={sobre ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", flexDirection: "column", background: "rgba(10,10,9,0.94)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", fontFamily: f.sans, color: c.ink }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: `1px solid ${c.edge}` }}>
        <span style={{ fontWeight: 600, fontSize: 14.5 }}>Ordinateur de PinBot</span>
        <span style={{ flex: 1, fontSize: 13, color: c.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{statut}</span>
        {boutonMain}
        <HButton
          onClick={() => (pleinEcran ? void document.exitFullscreen() : void racine.current?.requestFullscreen())}
          style={bouton}
          hover={{ background: c.blush }}
        >
          {pleinEcran ? "Quitter le plein écran" : "Plein écran"}
        </HButton>
        <HButton onClick={onFermer} aria-label="Réduire l'écran" title="Réduire (Échap)" style={{ ...bouton, width: 34, height: 34, padding: 0 }} hover={{ background: c.blush }}>
          ✕
        </HButton>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
        <motion.div
          initial={sobre ? false : { scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
          style={{
            // La plus grande taille qui tient dans la fenêtre, aux proportions de l'écran.
            width: "min(100%, calc((100vh - 100px) * 1.6))",
            aspectRatio: "1280 / 800",
            borderRadius: 12,
            overflow: "hidden",
            border: `1px solid ${enMain ? c.ink : c.edge}`,
            background: "#0e0e0d",
            boxShadow: c.ombre,
          }}
        >
          {children}
        </motion.div>
      </div>
      {!enMain ? (
        <div style={{ padding: "0 16px 14px", textAlign: "center", fontSize: 12.5, color: c.faint }}>
          Lecture seule : prenez la main pour utiliser la souris et le clavier.
        </div>
      ) : null}
    </motion.div>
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
