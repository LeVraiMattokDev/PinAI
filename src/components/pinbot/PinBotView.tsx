"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Answer } from "@/components/chat/Answer";
import { PointsDeSaisie, TexteBrillant } from "@/components/ui/effets";
import { BarreDeSaisie } from "@/components/ui/BarreDeSaisie";
import { HButton } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { Menu } from "@/components/ui/Menu";
import { EcranOrdinateur } from "@/components/pinbot/EcranOrdinateur";
import { libelleStatut } from "@/lib/pinbot/taches-rules";
import { c, f } from "@/lib/theme";

/**
 * L'écran de PinBot : le fil avec le bot, son activité en direct, et ce qu'il
 * attend de vous.
 *
 * Tout ce qui bouge arrive par le flux `/api/pinbot/flux` ; la page ne fait
 * qu'appliquer les événements dans l'ordre de leur numéro. Elle peut donc
 * être fermée et rouverte à tout moment : le bot, lui, continue dans le
 * worker.
 */

type Message = { id: string; role: string; contenu: string; createdAt: string };
type Evenement = {
  seq: number;
  type: string;
  donnees: Record<string, unknown>;
  tacheId: string | null;
  createdAt: string;
};
type Tache = { id: string; statut: string; declencheur: string } | null;
type Accord = { id: string; outil: string; motif: string };
type Routine = {
  id: string;
  nom: string;
  consigne: string;
  crons: string[];
  active: boolean;
  prochaineExecution: string | null;
  derniereExecution: string | null;
};
type Note = { id: string; contenu: string };

type Props = {
  pinbot: { id: string; nom: string; consignes: string; personaId: string | null };
  utilisateur: { nom: string | null; email: string };
  ordinateurInclus: boolean;
  messages: Message[];
  evenements: Evenement[];
  dernierSeq: number;
  tache: Tache;
  accords: Accord[];
  routines: Routine[];
  notes: Note[];
  assistants: { id: string; nom: string }[];
};

const ONGLETS = [
  { cle: "activite", libelle: "Activité" },
  { cle: "ordinateur", libelle: "Ordinateur" },
  { cle: "routines", libelle: "Routines" },
  { cle: "memoire", libelle: "Mémoire" },
  { cle: "reglages", libelle: "Réglages" },
] as const;
type Onglet = (typeof ONGLETS)[number]["cle"];

/** Les commandes `/` : des débuts de phrase, que le bot comprend sans syntaxe. */
const COMMANDES = [
  { cle: "routine", nom: "/routine", description: "Une tâche qui revient", texte: "Chaque lundi à 8 h, " },
  { cle: "rappel", nom: "/rappel", description: "Une seule fois, plus tard", texte: "Dans une heure, rappelle-moi de " },
  { cle: "retiens", nom: "/retiens", description: "Une note pour la suite", texte: "Retiens que " },
  { cle: "cherche", nom: "/cherche", description: "Une recherche sur le web", texte: "Cherche sur le web " },
  { cle: "ordinateur", nom: "/ordinateur", description: "Travailler sur son ordinateur", texte: "Sur ton ordinateur, " },
];

const heure = new Intl.DateTimeFormat("fr-CH", { hour: "2-digit", minute: "2-digit" });
const dateHeure = new Intl.DateTimeFormat("fr-CH", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const TERMINAUX = ["terminee", "echouee", "annulee"];

async function appeler(url: string, init?: RequestInit) {
  const r = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const corps = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(corps.error ?? "La demande a échoué.");
  return corps;
}

/** Ce qu'une ligne d'activité dit, en une phrase. */
function phraseActivite(e: Evenement): { texte: string; detail?: string; ton: "neutre" | "fort" | "alerte" } | null {
  const d = e.donnees;
  const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  switch (e.type) {
    case "outil":
      return { texte: s("resume"), detail: s("resultat") || undefined, ton: "neutre" };
    case "progression":
      return { texte: s("texte"), ton: "fort" };
    // L'appel d'outil qui a créé la note figure déjà dans le journal.
    case "note":
      return null;
    case "routine": {
      const a = s("action");
      if (a === "declenchee") return { texte: `Routine « ${s("nom")} » lancée`, ton: "fort" };
      if (a === "creation") return { texte: `Routine « ${s("nom")} » créée`, ton: "neutre" };
      if (a === "sautee") return { texte: `Routine « ${s("nom")} » sautée`, detail: s("raison"), ton: "alerte" };
      return { texte: "Routine annulée", ton: "neutre" };
    }
    case "accord":
      return { texte: s("statut") === "accepte" ? `Accordé : ${s("motif")}` : `Refusé : ${s("motif")}`, ton: "neutre" };
    case "tache": {
      const st = s("statut");
      if (st === "terminee" || st === "en_file") return null;
      if (st === "echouee") return { texte: "Tâche en échec", detail: s("message"), ton: "alerte" };
      if (st === "annulee") return { texte: "Tâche arrêtée", ton: "neutre" };
      return { texte: libelleStatut(st), ton: "fort" };
    }
    default:
      return null;
  }
}

/** Demande la permission de notifier, au premier envoi : un geste de l'utilisateur. */
function demanderNotifications() {
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

/**
 * Prévient l'utilisateur qui a quitté l'onglet : le bot attend une connexion,
 * un accord ou une réponse, et rien n'avance tant qu'il ne revient pas.
 */
function prevenir(titre: string, corps: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
  new Notification(titre, { body: corps.slice(0, 200), icon: "/icone-192.png", tag: "pinbot" });
}

export function PinBotView(props: Props) {
  const sobre = useReducedMotion();
  const [messages, setMessages] = useState<Message[]>(props.messages);
  const [evenements, setEvenements] = useState<Evenement[]>(props.evenements);
  const [tache, setTache] = useState<Tache>(props.tache);
  const [accords, setAccords] = useState<Accord[]>(props.accords);
  const [routines, setRoutines] = useState<Routine[]>(props.routines);
  const [notes, setNotes] = useState<Note[]>(props.notes);
  const [reglages, setReglages] = useState(props.pinbot);
  // Le bot attend qu'on prenne la main : l'écran vient de lui-même au premier plan.
  const [onglet, setOnglet] = useState<Onglet>(props.tache?.statut === "attend_reprise" ? "ordinateur" : "activite");
  // Sur un téléphone, le fil et le panneau ne tiennent pas côte à côte : on
  // montre l'un ou l'autre (voir `.pinbot-page[data-vue]`). Sur grand écran,
  // ce choix n'a aucun effet.
  const [vue, setVue] = useState<"fil" | "panneau">("fil");
  // Un clic sur « Prendre la main » dans le fil demande à l'onglet Ordinateur de
  // prendre la main et d'ouvrir l'écran en grand : un compteur, pour qu'un
  // second clic redemande la même chose.
  const [demandeMain, setDemandeMain] = useState(0);
  const nomRef = useRef(props.pinbot.nom);
  const [raisonReprise, setRaisonReprise] = useState<string | null>(
    props.tache?.statut === "attend_reprise"
      ? ([...props.messages].reverse().find((m) => m.role === "bot")?.contenu ?? null)
      : null
  );
  const [brouillon, setBrouillon] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  // ─── Le flux ──────────────────────────────────────────────────────────
  useEffect(() => {
    const source = new EventSource(`/api/pinbot/flux?apres=${props.dernierSeq}`);
    source.onmessage = (m) => {
      const e = JSON.parse(m.data) as Evenement;
      const d = e.donnees;
      if (e.type === "message") {
        setMessages((prev) =>
          prev.some((x) => x.id === d.id)
            ? prev
            : [...prev, { id: String(d.id), role: String(d.role), contenu: String(d.contenu), createdAt: String(d.createdAt) }]
        );
        return;
      }
      if (e.type === "tache") {
        const statut = String(d.statut);
        if (TERMINAUX.includes(statut)) {
          setTache((t) => (t && t.id === e.tacheId ? null : t));
          setAccords([]);
        } else if (e.tacheId) {
          setTache((t) => ({ id: e.tacheId!, statut, declencheur: t?.declencheur ?? "utilisateur" }));
        }
        if (statut === "attend_reprise") {
          setOnglet("ordinateur");
          setRaisonReprise(typeof d.raison === "string" ? d.raison : null);
        }
        if (["attend_reprise", "attend_accord", "attend_reponse"].includes(statut)) {
          prevenir(
            `${nomRef.current} a besoin de vous`,
            typeof d.raison === "string" ? d.raison : typeof d.question === "string" ? d.question : "Ouvrez PinBot pour continuer."
          );
        }
        if (statut === "attend_accord" && d.accord && typeof d.accord === "object") {
          const a = d.accord as Accord;
          setAccords((prev) => (prev.some((x) => x.id === a.id) ? prev : [...prev, a]));
        }
      }
      if (e.type === "accord") setAccords((prev) => prev.filter((a) => a.id !== d.id));
      if (e.type === "routine") void appeler("/api/pinbot/routines").then((r) => setRoutines(r.routines)).catch(() => undefined);
      if (e.type === "note") void appeler("/api/pinbot/notes").then((r) => setNotes(r.notes)).catch(() => undefined);
      setEvenements((prev) => {
        // L'appel d'outil arrive deux fois, lancé puis fini : la seconde
        // remplace la première plutôt que de doubler la ligne.
        if (e.type === "outil" && d.statut === "fini") {
          const i = prev.findIndex((x) => x.type === "outil" && x.donnees.appel === d.appel);
          if (i >= 0) {
            const copie = prev.slice();
            copie[i] = e;
            return copie;
          }
        }
        return [...prev.slice(-299), e];
      });
    };
    return () => source.close();
  }, [props.dernierSeq]);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: sobre ? "auto" : "smooth", block: "end" });
  }, [messages.length, accords.length, tache?.statut, sobre]);

  // L'onglet porte un repère tant que le bot attend quelque chose de vous.
  useEffect(() => {
    const base = document.title.replace(/^\(!\) /, "");
    document.title = tache?.statut.startsWith("attend_") ? `(!) ${base}` : base;
  }, [tache?.statut]);

  const enTravail = tache?.statut === "en_cours" || tache?.statut === "en_file";
  const derniereEtape = useMemo(() => {
    if (!tache) return null;
    const e = [...evenements].reverse().find((x) => x.tacheId === tache.id && (x.type === "outil" || x.type === "progression"));
    return e ? phraseActivite(e)?.texte ?? null : null;
  }, [evenements, tache]);

  // « C'est fait » : la main est rendue, même si l'utilisateur ne l'a jamais
  // prise (déjà connecté, par exemple), et la tâche repart.
  const continuer = async () => {
    try {
      await appeler("/api/pinbot/ordinateur", { method: "POST", body: JSON.stringify({ action: "rendre" }) });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Reprise impossible.");
    }
  };

  const envoyer = async () => {
    demanderNotifications();
    const texte = brouillon.trim();
    if (!texte || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await appeler("/api/pinbot/messages", { method: "POST", body: JSON.stringify({ texte }) });
      setBrouillon("");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setEnvoi(false);
    }
  };

  const arreter = async () => {
    if (!tache) return;
    try {
      await appeler(`/api/pinbot/taches/${tache.id}`, { method: "POST", body: JSON.stringify({ action: "arreter" }) });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Arrêt impossible.");
    }
  };

  const decider = async (id: string, decision: "accepter" | "refuser") => {
    try {
      await appeler(`/api/pinbot/accords/${id}`, { method: "POST", body: JSON.stringify({ decision }) });
      setAccords((prev) => prev.filter((a) => a.id !== id));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Décision non enregistrée.");
    }
  };

  return (
    <div
      className="chat-scope pinbot-page"
      data-vue={vue}
      style={{ display: "flex", height: "100vh", background: c.paper, color: c.ink, fontFamily: f.sans, fontSize: 15, lineHeight: 1.6, overflow: "hidden" }}
    >
      {/* ─── Le fil ─────────────────────────────────────────────────── */}
      <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header
          style={{
            minHeight: 60,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "10px 24px",
            borderBottom: `1px solid ${c.edge}`,
          }}
        >
          {/* 40 px de côté : la flèche seule faisait une cible de 15 px,
              trop petite pour un doigt. */}
          <Link
            href="/chat"
            aria-label="Retour au chat"
            title="Retour au chat"
            style={{ display: "grid", placeItems: "center", width: 40, height: 40, margin: "0 -10px", color: c.muted, fontSize: 18 }}
          >
            ←
          </Link>
          <LogoMark size={26} bouncing={enTravail} rings={false} />
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.25, minWidth: 0, flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{reglages.nom}</h1>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: c.faint }} aria-live="polite">
              {enTravail ? (
                <span aria-hidden className="pinbot-pouls" style={{ width: 7, height: 7, flex: "none", borderRadius: "50%", background: c.signature }} />
              ) : null}
              {tache ? libelleStatut(tache.statut) : "Au repos"}
              {tache && derniereEtape && enTravail ? ` · ${derniereEtape}` : ""}
            </span>
          </div>
          <AnimatePresence>
            {tache ? (
              <motion.div initial={sobre ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                <HButton
                  onClick={() => void arreter()}
                  style={{ padding: "7px 14px", borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink, fontSize: 13.5, cursor: "pointer" }}
                  hover={{ background: c.blush }}
                >
                  ■ Arrêter
                </HButton>
              </motion.div>
            ) : null}
          </AnimatePresence>
          <button
            type="button"
            className="pinbot-vers-panneau"
            onClick={() => setVue("panneau")}
            style={{ alignItems: "center", gap: 6, minHeight: 40, padding: "0 14px", borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink, fontSize: 13.5, cursor: "pointer" }}
          >
            {ONGLETS.find((o) => o.cle === onglet)?.libelle ?? "Panneau"} ›
          </button>
        </header>

        <div style={{ flex: 1, overflowY: "auto", padding: "28px 24px 12px" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
            {messages.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "40px 0", color: c.muted }}>
                <h2 style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", color: c.ink }}>
                  Confiez-lui une tâche, et fermez l&apos;onglet si vous voulez.
                </h2>
                <p style={{ margin: 0, maxWidth: "56ch" }}>
                  {reglages.nom} la mène jusqu&apos;au bout sur le serveur, vous montre chaque étape ici,
                  et s&apos;arrête pour vous demander avant toute action qui vous engage. Il peut aussi
                  revenir à heure fixe : « chaque lundi à 8 h, fais-moi le point sur… ».
                </p>
              </div>
            ) : null}

            {messages.map((m) =>
              m.role === "utilisateur" ? (
                <motion.div
                  key={m.id}
                  initial={sobre ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ alignSelf: "flex-end", maxWidth: "80%", padding: "12px 16px", background: "#222220", borderRadius: 16, whiteSpace: "pre-wrap" }}
                >
                  {m.contenu}
                </motion.div>
              ) : (
                <motion.div
                  key={m.id}
                  initial={sobre ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ display: "flex", flexDirection: "column", gap: 10 }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <LogoMark size={22} bouncing={false} rings={false} />
                    <span style={{ fontWeight: 600 }}>{reglages.nom}</span>
                    <span style={{ fontSize: 12, color: c.faint }}>{heure.format(new Date(m.createdAt))}</span>
                  </div>
                  <Answer text={m.contenu} />
                </motion.div>
              )
            )}

            <AnimatePresence>
              {accords.map((a) => (
                <motion.div
                  key={a.id}
                  layout={!sobre}
                  initial={sobre ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  role="alertdialog"
                  aria-label="Accord demandé"
                  style={{ display: "flex", flexDirection: "column", gap: 12, padding: 18, background: c.card, border: `1px solid ${c.amber}`, borderRadius: 16 }}
                >
                  <span style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: c.amber }}>Votre accord est nécessaire</span>
                  <span style={{ fontSize: 16 }}>
                    {reglages.nom} veut <strong>{a.motif}</strong>.
                  </span>
                  <span style={{ fontSize: 13, color: c.faint }}>
                    Rien n&apos;est fait tant que vous n&apos;avez pas accepté. Refuser n&apos;arrête pas la tâche : le bot cherchera une autre voie.
                  </span>
                  <div style={{ display: "flex", gap: 10 }}>
                    <HButton
                      onClick={() => void decider(a.id, "accepter")}
                      style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: c.accentDeep, color: c.card, fontWeight: 600, cursor: "pointer" }}
                      hover={{ background: c.accentHover }}
                    >
                      Accepter
                    </HButton>
                    <HButton
                      onClick={() => void decider(a.id, "refuser")}
                      style={{ padding: "9px 18px", borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink, cursor: "pointer" }}
                      hover={{ background: c.blush }}
                    >
                      Refuser
                    </HButton>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {enTravail ? (
              <div role="status" style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}>
                <PointsDeSaisie couleur={c.ink} />
                <TexteBrillant texte={derniereEtape ?? `${reglages.nom} se met au travail…`} base={c.faint} />
              </div>
            ) : null}
            <AnimatePresence>
              {tache?.statut === "attend_reprise" ? (
                <motion.div
                  key="reprise"
                  initial={sobre ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  role="alertdialog"
                  aria-label="PinBot a besoin de vous"
                  style={{ display: "flex", flexDirection: "column", gap: 12, padding: 18, background: c.card, border: `1px solid ${c.amber}`, borderRadius: 16 }}
                >
                  <span style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: c.amber }}>
                    {reglages.nom} a besoin de vous
                  </span>
                  <span style={{ fontSize: 16 }}>{raisonReprise ?? "Prenez la main sur l'écran, faites ce qui est demandé, puis revenez ici."}</span>
                  <span style={{ fontSize: 13, color: c.faint }}>
                    Vos mots de passe et codes ne passent jamais par le bot : vous les tapez vous-même, sur son écran.
                  </span>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <HButton
                      onClick={() => {
                        setOnglet("ordinateur");
                        setDemandeMain((n) => n + 1);
                      }}
                      style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: c.accentDeep, color: c.card, fontWeight: 600, cursor: "pointer" }}
                      hover={{ background: c.accentHover }}
                    >
                      Prendre la main
                    </HButton>
                    <HButton
                      onClick={() => void continuer()}
                      style={{ padding: "9px 18px", borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink, cursor: "pointer" }}
                      hover={{ background: c.blush }}
                    >
                      C&apos;est fait, continuer
                    </HButton>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
            <div ref={fin} />
          </div>
        </div>

        <div style={{ padding: "8px 24px 22px" }}>
          {erreur ? (
            <div role="alert" style={{ maxWidth: 760, margin: "0 auto 10px", padding: "10px 14px", background: c.redBg, border: `1px solid ${c.red}`, borderRadius: 12, fontSize: 14 }}>
              {erreur}
            </div>
          ) : null}
          <div style={{ maxWidth: 760, margin: "0 auto" }}>
            <BarreDeSaisie
              valeur={brouillon}
              onChange={setBrouillon}
              onErreurDictee={setErreur}
              onEnvoyer={() => void envoyer()}
              onArreter={() => void arreter()}
              occupe={enTravail}
              libelle={`Message à ${reglages.nom}`}
              placeholder={
                tache?.statut === "attend_reponse"
                  ? "Votre réponse…"
                  : enTravail
                    ? "Ajouter une précision pendant qu'il travaille…"
                    : `Confiez une tâche à ${reglages.nom}…`
              }
              commandes={COMMANDES}
              pied={
                enTravail ? (
                  "Champ vide : le carré arrête la tâche"
                ) : (
                  <>
                    / pour les commandes<span className="seulement-clavier"> · Maj + Entrée pour aller à la ligne</span>
                  </>
                )
              }
            />
          </div>
        </div>
      </main>

      {/* ─── Le panneau ─────────────────────────────────────────────── */}
      <aside
        className="pinbot-panneau"
        style={{ width: 420, flex: "none", display: "flex", flexDirection: "column", background: c.sand, borderLeft: `1px solid ${c.edge}` }}
      >
        <nav aria-label="Panneau PinBot" style={{ display: "flex", gap: 2, padding: "12px 12px 0", borderBottom: `1px solid ${c.edge}`, overflowX: "auto", scrollbarWidth: "none" }}>
          <button
            type="button"
            className="pinbot-vers-fil"
            onClick={() => setVue("fil")}
            style={{ flex: "none", padding: "8px 10px 12px", border: "none", background: "transparent", cursor: "pointer", color: c.ink, fontSize: 13.5 }}
          >
            ‹ Fil
          </button>
          {ONGLETS.map((o) => (
            <button
              key={o.cle}
              type="button"
              onClick={() => setOnglet(o.cle)}
              aria-current={onglet === o.cle ? "page" : undefined}
              style={{ position: "relative", flex: "none", padding: "8px 10px 12px", border: "none", background: "transparent", cursor: "pointer", color: onglet === o.cle ? c.ink : c.faint, fontSize: 13.5, fontWeight: onglet === o.cle ? 600 : 400 }}
            >
              {o.libelle}
              {onglet === o.cle ? (
                <motion.span
                  layoutId={sobre ? undefined : "pinbot-onglet"}
                  aria-hidden
                  style={{ position: "absolute", left: 8, right: 8, bottom: -1, height: 2, borderRadius: 2, background: c.ink }}
                />
              ) : null}
            </button>
          ))}
        </nav>

        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={onglet}
              initial={sobre ? false : { opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={sobre ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: -8 }}
              transition={{ duration: 0.16 }}
            >
              {onglet === "activite" ? <PanneauActivite evenements={evenements} /> : null}
              {onglet === "ordinateur" ? (
                <EcranOrdinateur
                  inclus={props.ordinateurInclus}
                  attendReprise={tache?.statut === "attend_reprise"}
                  demandeMain={demandeMain}
                />
              ) : null}
              {onglet === "routines" ? <PanneauRoutines routines={routines} setRoutines={setRoutines} onErreur={setErreur} /> : null}
              {onglet === "memoire" ? <PanneauMemoire notes={notes} setNotes={setNotes} onErreur={setErreur} /> : null}
              {onglet === "reglages" ? (
                <PanneauReglages reglages={reglages} setReglages={setReglages} assistants={props.assistants} onErreur={setErreur} />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </aside>
    </div>
  );
}

function PanneauActivite({ evenements }: { evenements: Evenement[] }) {
  const lignes = evenements
    .map((e) => ({ e, p: phraseActivite(e) }))
    .filter((x): x is { e: Evenement; p: NonNullable<ReturnType<typeof phraseActivite>> } => x.p !== null)
    .reverse();
  if (lignes.length === 0) {
    return <p style={{ margin: 0, color: c.faint, fontSize: 14 }}>Chaque étape du bot s&apos;affichera ici : recherches, pages ouvertes, commandes, accords demandés.</p>;
  }
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      {lignes.map(({ e, p }) => (
        <li key={e.seq} className="pfx-liste" style={{ display: "flex", gap: 10, padding: "8px 6px", borderRadius: 8 }}>
          <span
            aria-hidden
            style={{
              marginTop: 8,
              width: 6,
              height: 6,
              flex: "none",
              borderRadius: "50%",
              background: p.ton === "alerte" ? c.red : p.ton === "fort" ? c.ink : c.faint,
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", minWidth: 0, gap: 2 }}>
            <span style={{ fontSize: 13.5, color: p.ton === "alerte" ? c.red : c.ink, overflowWrap: "anywhere", fontFamily: e.type === "outil" && p.texte.startsWith("$") ? f.mono : f.sans }}>
              {p.texte}
            </span>
            {p.detail ? <span style={{ fontSize: 12.5, color: c.faint, overflowWrap: "anywhere" }}>{p.detail}</span> : null}
            <span style={{ fontSize: 11.5, color: c.faint }}>{heure.format(new Date(e.createdAt))}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

function PanneauRoutines({
  routines,
  setRoutines,
  onErreur,
}: {
  routines: Routine[];
  setRoutines: (r: Routine[]) => void;
  onErreur: (m: string) => void;
}) {
  const recharger = async () => setRoutines((await appeler("/api/pinbot/routines")).routines);
  const basculer = async (r: Routine) => {
    try {
      await appeler(`/api/pinbot/routines/${r.id}`, { method: "PATCH", body: JSON.stringify({ active: !r.active }) });
      await recharger();
    } catch (e) {
      onErreur(e instanceof Error ? e.message : "Modification impossible.");
    }
  };
  const supprimer = async (r: Routine) => {
    if (!window.confirm(`Supprimer la routine « ${r.nom} » ?`)) return;
    await appeler(`/api/pinbot/routines/${r.id}`, { method: "DELETE" }).catch(() => undefined);
    await recharger();
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>
        Demandez-les simplement dans le fil (« tous les matins à 7 h, résume-moi… ») : le bot les crée lui-même. Elles tournent même onglet fermé.
      </p>
      {routines.length === 0 ? <p style={{ margin: 0, color: c.muted, fontSize: 14 }}>Aucune routine pour l&apos;instant.</p> : null}
      {routines.map((r) => (
        <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 6, padding: 14, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 14, opacity: r.active ? 1 : 0.6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, flex: 1 }}>{r.nom}</span>
            <Menu
              etiquette={`Actions sur la routine ${r.nom}`}
              alignement="droite"
              largeur={180}
              declencheur="⋯"
              styleBouton={{ width: 28, height: 28, borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink }}
              entrees={[
                { libelle: r.active ? "Mettre en pause" : "Réactiver", onSelect: () => void basculer(r) },
                { separateur: true },
                { libelle: "Supprimer", danger: true, onSelect: () => void supprimer(r) },
              ]}
            />
          </div>
          <span style={{ fontSize: 13.5, color: c.muted }}>{r.consigne}</span>
          <span style={{ fontSize: 12, color: c.faint, fontFamily: f.mono }}>
            {r.crons[0] === "@once" ? "une fois" : r.crons.join(" · ")}
            {r.prochaineExecution ? ` — prochaine : ${dateHeure.format(new Date(r.prochaineExecution))}` : r.active ? "" : " — en pause"}
          </span>
        </div>
      ))}
    </div>
  );
}

function PanneauMemoire({
  notes,
  setNotes,
  onErreur,
}: {
  notes: Note[];
  setNotes: (n: Note[]) => void;
  onErreur: (m: string) => void;
}) {
  const [nouvelle, setNouvelle] = useState("");
  const recharger = async () => setNotes((await appeler("/api/pinbot/notes")).notes);
  const ajouter = async () => {
    if (nouvelle.trim().length < 2) return;
    try {
      await appeler("/api/pinbot/notes", { method: "POST", body: JSON.stringify({ contenu: nouvelle }) });
      setNouvelle("");
      await recharger();
    } catch (e) {
      onErreur(e instanceof Error ? e.message : "Note non enregistrée.");
    }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <p style={{ margin: 0, fontSize: 13.5, color: c.faint }}>
        Ce que le bot sait de vous et de votre travail. Toutes ces notes sont jointes à chaque tâche, telles quelles.
      </p>
      {notes.map((n) => (
        <div key={n.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "10px 12px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 12 }}>
          <span style={{ flex: 1, fontSize: 14 }}>{n.contenu}</span>
          <HButton
            aria-label="Supprimer cette note"
            onClick={() => void appeler(`/api/pinbot/notes/${n.id}`, { method: "DELETE" }).then(recharger).catch(() => undefined)}
            style={{ border: "none", background: "transparent", color: c.faint, cursor: "pointer", fontSize: 15 }}
            hover={{ color: c.red }}
          >
            ×
          </HButton>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={nouvelle}
          onChange={(e) => setNouvelle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void ajouter();
          }}
          placeholder="Ajouter une note…"
          aria-label="Nouvelle note"
          maxLength={500}
          style={{ flex: 1, padding: "9px 12px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 10, color: c.ink }}
        />
        <HButton
          onClick={() => void ajouter()}
          style={{ padding: "9px 14px", borderRadius: 10, border: "none", background: c.accentDeep, color: c.card, fontWeight: 600, cursor: "pointer" }}
          hover={{ background: c.accentHover }}
        >
          Ajouter
        </HButton>
      </div>
    </div>
  );
}

function PanneauReglages({
  reglages,
  setReglages,
  assistants,
  onErreur,
}: {
  reglages: Props["pinbot"];
  setReglages: (r: Props["pinbot"]) => void;
  assistants: { id: string; nom: string }[];
  onErreur: (m: string) => void;
}) {
  const [brouillon, setBrouillon] = useState(reglages);
  const [enregistre, setEnregistre] = useState(false);
  const enregistrer = async () => {
    try {
      const r = await appeler("/api/pinbot", {
        method: "PATCH",
        body: JSON.stringify({ nom: brouillon.nom, consignes: brouillon.consignes, personaId: brouillon.personaId }),
      });
      setReglages({ ...brouillon, ...r.pinbot });
      setEnregistre(true);
      setTimeout(() => setEnregistre(false), 1600);
    } catch (e) {
      onErreur(e instanceof Error ? e.message : "Réglages non enregistrés.");
    }
  };
  const champ = { padding: "9px 12px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 10, color: c.ink, fontFamily: f.sans, fontSize: 14 } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: c.muted }}>
        Nom
        <input value={brouillon.nom} maxLength={40} onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })} style={champ} />
      </label>
      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: c.muted }}>
        Assistant
        <select value={brouillon.personaId ?? ""} onChange={(e) => setBrouillon({ ...brouillon, personaId: e.target.value || null })} style={champ}>
          <option value="">Celui de votre forfait</option>
          {assistants.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nom}
            </option>
          ))}
        </select>
      </label>
      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: c.muted }}>
        Consignes permanentes
        <textarea
          value={brouillon.consignes}
          maxLength={4000}
          rows={7}
          onChange={(e) => setBrouillon({ ...brouillon, consignes: e.target.value })}
          placeholder="Ex. : écris-moi en tutoyant, envoie les résumés en listes à puces, mes clients sont surtout en Valais."
          style={{ ...champ, resize: "vertical", lineHeight: 1.5 }}
        />
      </label>
      <HButton
        onClick={() => void enregistrer()}
        style={{ alignSelf: "flex-start", padding: "9px 18px", borderRadius: 999, border: "none", background: c.accentDeep, color: c.card, fontWeight: 600, cursor: "pointer" }}
        hover={{ background: c.accentHover }}
      >
        {enregistre ? "Enregistré ✓" : "Enregistrer"}
      </HButton>
    </div>
  );
}
