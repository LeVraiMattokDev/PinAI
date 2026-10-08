"use client";

import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { BoutonDictee, ajouterDictee } from "@/components/ui/Dictee";
import { Volet } from "@/components/ui/Menu";
import { useTextes } from "@/components/ui/Langue";
import { T_SAISIE } from "@/lib/textes/saisie";
import { c, f } from "@/lib/theme";

/**
 * La barre de saisie de PinAI et de PinBot, d'après la « Prompt Bar » de
 * React Bits, réécrite pour le projet.
 *
 * Des pièces plutôt qu'un bloc : le composeur du chat a ses pièces jointes,
 * ses images et ses quotas, et n'a besoin que de certaines. On y trouve la
 * flèche d'envoi qui devient un carré d'arrêt, le champ qui grandit, les
 * étincelles de l'effort maximal qui suivent la frappe, le curseur d'effort,
 * et les menus `/` (commandes) et `@` (sources). `BarreDeSaisie`, en bas du
 * fichier, les assemble pour PinBot.
 *
 * Comme partout : `prefers-reduced-motion` coupe le mouvement, pas la
 * fonction.
 */

/* ─── Flèche d'envoi et carré d'arrêt ─────────────────────────────────── */

// Sept points chacun, pour que l'un se change en l'autre point par point.
const FLECHE = [12, 5, 18, 11, 14, 11, 14, 19, 10, 19, 10, 11, 6, 11];
const CARRE = [12, 7, 17, 7, 17, 12, 17, 17, 7, 17, 7, 12, 7, 7];

function chemin(t: number) {
  let d = "";
  for (let i = 0; i < FLECHE.length; i += 2) {
    const x = FLECHE[i] + (CARRE[i] - FLECHE[i]) * t;
    const y = FLECHE[i + 1] + (CARRE[i + 1] - FLECHE[i + 1]) * t;
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
}

/**
 * La flèche se replie en carré quand une réponse est en cours, et revient
 * quand elle se termine. À mi-chemin elle se pince et penche — un geste, pas
 * une décoration : on voit que le bouton a changé de rôle.
 */
export function GlypheEnvoi({ occupe, duree = 240, pincement = 0.12, inclinaison = 8 }: {
  occupe: boolean;
  duree?: number;
  pincement?: number;
  inclinaison?: number;
}) {
  const sobre = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  const trace = useRef<SVGPathElement>(null);
  const sens = useRef(occupe ? 1 : -1);
  const t = useMotionValue(occupe ? 1 : 0);

  useEffect(() => {
    sens.current = occupe ? 1 : -1;
    const cible = occupe ? 1 : 0;
    if (t.get() === cible) return;
    const anim = animate(t, cible, sobre ? { duration: 0 } : { duration: duree / 1000, ease: [0.77, 0, 0.175, 1] });
    return () => anim.stop();
  }, [occupe, duree, sobre, t]);

  useMotionValueEvent(t, "change", (v) => {
    trace.current?.setAttribute("d", chemin(v));
    const geste = sobre ? 0 : Math.sin(v * Math.PI);
    const sx = 1 - pincement * geste;
    if (svg.current) {
      svg.current.style.transform = geste ? `rotate(${sens.current * inclinaison * geste}deg) scale(${sx}, ${1 / sx})` : "";
    }
  });

  return (
    <svg ref={svg} viewBox="0 0 24 24" width={18} height={18} aria-hidden fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path ref={trace} d={chemin(t.get())} />
    </svg>
  );
}

/** Le bouton d'envoi : éteint tant qu'il n'y a rien à envoyer, enfoncé sous le doigt. */
export function BoutonEnvoi({
  arme,
  occupe,
  onClick,
  disabled,
  libelle,
}: {
  arme: boolean;
  occupe: boolean;
  onClick: () => void;
  disabled?: boolean;
  libelle?: string;
}) {
  const [appui, setAppui] = useState(false);
  const t = useTextes(T_SAISIE);
  const allume = (arme || occupe) && !disabled;
  return (
    <button
      type="button"
      aria-label={libelle ?? (occupe ? t.arreter : t.envoyer)}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={(e) => {
        if (e.button === 0 && allume) setAppui(true);
      }}
      onPointerUp={() => setAppui(false)}
      onPointerLeave={() => setAppui(false)}
      className="barre-envoi"
      style={{
        flex: "none",
        width: 36,
        height: 36,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "none",
        borderRadius: 11,
        // La signature quand il y a de quoi envoyer ; l'arrêt reste neutre,
        // ce n'est pas une action qu'on veut mettre en avant.
        background: allume ? (arme && !disabled ? c.signature : c.accentDeep) : c.clay,
        color: allume ? c.card : c.faint,
        cursor: disabled ? "not-allowed" : "pointer",
        transform: `scale(${appui ? 0.96 : 1})`,
        transition: "transform 120ms ease, background 160ms ease, color 160ms ease",
      }}
    >
      <GlypheEnvoi occupe={occupe} />
    </button>
  );
}

/* ─── Champ qui grandit ───────────────────────────────────────────────── */

/** Le champ prend une ligne par ligne écrite, jusqu'à `lignes`, puis défile. */
export function useChampAuto(ref: RefObject<HTMLTextAreaElement | null>, valeur: string, lignes = 8, hauteurLigne = 24) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    const max = lignes * hauteurLigne;
    el.style.height = `${Math.max(hauteurLigne, Math.min(el.scrollHeight, max))}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [ref, valeur, lignes, hauteurLigne]);
}

/* ─── Étincelles de l'effort maximal ──────────────────────────────────── */

export type Energie = { niveau: number; frappes: number };

/** L'énergie de la frappe : chaque touche l'augmente, le temps la dissipe. */
export function useEnergieFrappe() {
  const energie = useRef<Energie>({ niveau: 0, frappes: 0 });
  const frappe = useCallback(() => {
    energie.current.niveau = Math.min(1.6, energie.current.niveau + 0.22);
    energie.current.frappes = Math.min(4, energie.current.frappes + 1);
  }, []);
  return { energie, frappe };
}

/**
 * Des étincelles qui montent dans le champ quand l'effort est au maximum.
 * Elles accélèrent, grossissent et brillent avec la vitesse de frappe : le
 * réglage le plus coûteux se voit pendant qu'on écrit, pas seulement dans un
 * menu. Rien ne s'ajoute à la frappe, pour ne pas en faire un feu d'artifice.
 */
export function EtincellesSaisie({ actif, couleur, energie }: { actif: boolean; couleur: string; energie: RefObject<Energie> }) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const toile = ref.current;
    const ctx = toile?.getContext("2d");
    if (!actif || sobre || !toile || !ctx) return;
    type Point = { x: number; y: number; r: number; vy: number; ecart: number; phase: number; vie: number; duree: number };
    const points: Point[] = [];
    let w = 0;
    let h = 0;
    let image = 0;
    let avant = performance.now();
    let attente = 0;
    let vitesse = 1;
    let eclat = 0;
    const dimensionne = () => {
      const r = toile.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      toile.width = Math.round(w * dpr);
      toile.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const naitre = (dedans: boolean) =>
      points.push({
        x: Math.random() * w,
        y: dedans ? h * (0.2 + Math.random() * 0.8) : h + 3,
        r: 0.9 + Math.random() * 1.1,
        vy: -(7 + Math.random() * 9),
        ecart: (Math.random() - 0.5) * 10,
        phase: Math.random() * Math.PI * 2,
        vie: dedans ? Math.random() * 1.2 : 0,
        duree: 2.4 + Math.random() * 2.4,
      });
    const pas = (maintenant: number) => {
      const dt = Math.min(0.05, (maintenant - avant) / 1000);
      avant = maintenant;
      const e = energie.current;
      e.niveau *= Math.exp(-dt / 0.8);
      eclat *= Math.exp(-dt / 0.16);
      if (e.frappes > 0) {
        e.frappes = 0;
        eclat = 1;
      }
      vitesse += (1 + e.niveau * 6 - vitesse) * (1 - Math.exp(-dt / 0.15));
      attente += dt;
      while (attente > 0.14) {
        attente -= 0.14;
        if (points.length < 30) naitre(false);
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = couleur;
      ctx.shadowColor = couleur;
      ctx.shadowBlur = 6 + e.niveau * 10 + eclat * 6;
      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i];
        p.vie += dt;
        if (p.vie > p.duree) {
          points.splice(i, 1);
          continue;
        }
        const k = p.vie / p.duree;
        const scintille = 0.7 + 0.3 * Math.sin((maintenant / 160) * (1 + e.niveau) + p.phase);
        p.y += p.vy * dt * vitesse;
        if (p.y < -4) {
          p.y = h + 3;
          p.x = Math.random() * w;
        }
        // Les étincelles s'effacent en approchant des bords du champ.
        const bord = Math.min(1, Math.max(0, p.y / 14), Math.max(0, (h - p.y) / 14));
        ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * (0.9 + e.niveau * 0.25) * scintille) * bord;
        ctx.beginPath();
        ctx.arc(p.x + Math.sin((maintenant / 900) * (1 + e.niveau * 0.8) + p.phase) * p.ecart, p.y, p.r * scintille * (1 + e.niveau * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      image = requestAnimationFrame(pas);
    };
    dimensionne();
    for (let i = 0; i < 26; i++) naitre(true);
    const ro = new ResizeObserver(dimensionne);
    ro.observe(toile);
    image = requestAnimationFrame(pas);
    return () => {
      cancelAnimationFrame(image);
      ro.disconnect();
      ctx.clearRect(0, 0, w, h);
    };
  }, [actif, sobre, couleur, energie]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", borderRadius: "inherit", pointerEvents: "none", opacity: actif ? 1 : 0, transition: "opacity 300ms ease" }}
    />
  );
}

/** Le voile de l'effort maximal, posé sur le champ. */
export const VOILE_MAX: CSSProperties = {
  borderColor: "rgba(236,235,232,0.32)",
  backgroundImage: "radial-gradient(120% 140% at 50% 120%, rgba(236,235,232,0.10), transparent 60%)",
};

/* ─── Curseur d'effort ────────────────────────────────────────────────── */

export type PasEffort = { valeur: string; libelle: string };

const BORD = 11;

/**
 * L'effort en curseur, du plus rapide au plus réfléchi. Un réglage par
 * défaut à part, puisqu'il n'est pas un cran de l'échelle : c'est l'assistant
 * qui décide.
 */
export function CurseurEffort({
  pas,
  valeur,
  onChange,
  parDefaut,
}: {
  pas: PasEffort[];
  valeur: string;
  onChange: (v: string) => void;
  /** Libellé du réglage hors échelle, s'il existe (« Par défaut »). */
  parDefaut?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const t = useTextes(T_SAISIE);
  const racine = useRef<HTMLDivElement>(null);
  const index = pas.findIndex((p) => p.valeur === valeur);
  const max = index === pas.length - 1 && pas.length > 1;
  const libelle = index >= 0 ? pas[index].libelle : (parDefaut ?? pas[0]?.libelle ?? "");

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouvert]);

  const position = (i: number) => `calc(${BORD}px + (100% - ${BORD * 2}px) * ${i / Math.max(1, pas.length - 1)})`;
  const choisir = (i: number) => {
    const n = Math.max(0, Math.min(pas.length - 1, i));
    if (pas[n].valeur !== valeur) onChange(pas[n].valeur);
  };
  const depuisPointeur = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = (e.clientX - r.left - BORD) / Math.max(1, r.width - 2 * BORD);
    choisir(Math.round(k * (pas.length - 1)));
  };
  const i = Math.max(0, index);

  return (
    <div ref={racine} style={{ position: "relative" }}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        onClick={() => setOuvert((v) => !v)}
        className="menu-entree"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          height: 34,
          padding: "0 11px",
          border: `1px solid ${max ? "rgba(236,235,232,0.35)" : c.edge}`,
          borderRadius: 9,
          background: ouvert || max ? c.blush : c.sand,
          color: c.ink,
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        {max ? <span aria-hidden>✦</span> : null}
        {libelle}
      </button>
      <Volet
        ouvert={ouvert}
        sens="haut"
        role="dialog"
        aria-label={t.effortReponse}
        style={{ position: "absolute", bottom: "calc(100% + 8px)", left: 0, zIndex: 31, width: 260, padding: "12px 14px 14px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 14, boxShadow: c.ombre }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: c.faint }}>{t.effort}</span>
          <span style={{ marginLeft: "auto", fontSize: 13.5, fontWeight: 600 }}>{libelle}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0 6px", fontSize: 11.5, color: c.faint }}>
          <span>{t.plusRapide}</span>
          <span>{t.plusReflechi}</span>
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={t.effort}
          aria-valuemin={0}
          aria-valuemax={pas.length - 1}
          aria-valuenow={i}
          aria-valuetext={libelle}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            depuisPointeur(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons & 1) depuisPointeur(e);
          }}
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
            if (d) {
              e.preventDefault();
              choisir(i + d);
            } else if (e.key === "Home") choisir(0);
            else if (e.key === "End") choisir(pas.length - 1);
            else if (e.key === "Escape") setOuvert(false);
          }}
          style={{ position: "relative", height: 22, borderRadius: 999, background: c.clay, cursor: "pointer", touchAction: "none" }}
        >
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: index === pas.length - 1 ? "100%" : `calc(${position(i)} + 7px)`,
              borderRadius: 999,
              background: max ? c.ink : c.accent,
              opacity: index < 0 ? 0.25 : 1,
              transition: "width 180ms cubic-bezier(.2,.7,.2,1), background 180ms ease",
            }}
          />
          {pas.map((p, k) => (
            <i key={p.valeur} aria-hidden style={{ position: "absolute", top: "50%", left: position(k), width: 4, height: 4, marginLeft: -2, marginTop: -2, borderRadius: "50%", background: k <= i && index >= 0 ? c.card : c.faint }} />
          ))}
          <span
            aria-hidden
            style={{ position: "absolute", top: "50%", left: position(i), width: 16, height: 16, marginLeft: -8, marginTop: -8, borderRadius: "50%", background: c.ink, boxShadow: "0 2px 8px rgba(0,0,0,.4)", transition: "left 180ms cubic-bezier(.2,.7,.2,1)", opacity: index < 0 ? 0.5 : 1 }}
          />
        </div>
        {parDefaut ? (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOuvert(false);
            }}
            style={{ marginTop: 12, padding: 0, border: "none", background: "transparent", color: index < 0 ? c.ink : c.faint, fontSize: 12.5, cursor: "pointer", textDecoration: index < 0 ? "none" : "underline" }}
          >
            {index < 0 ? t.assistantDecide(parDefaut) : t.revenirA(parDefaut)}
          </button>
        ) : null}
      </Volet>
    </div>
  );
}

/* ─── Menus « / » et « @ » ────────────────────────────────────────────── */

export type EntreeJeton = { cle: string; nom: string; description?: string; icone?: ReactNode };

/** Le jeton tapé en fin de saisie : « /ré » ou « @we ». */
export function jetonEnCours(brouillon: string): { type: "/" | "@"; requete: string; debut: number } | null {
  const m = /(^|\s)([@/])([\p{L}\p{N}_-]*)$/u.exec(brouillon);
  if (!m) return null;
  return { type: m[2] as "/" | "@", requete: m[3].toLowerCase(), debut: m.index + m[1].length };
}

/**
 * Le menu qui s'ouvre sur un `/` ou un `@` en fin de saisie. Les flèches s'y
 * déplacent, Entrée ou Tab choisissent, Échap ferme jusqu'au prochain
 * caractère. La surbrillance glisse d'une ligne à l'autre au lieu de sauter.
 */
export function useMenuJeton({
  brouillon,
  commandes = [],
  mentions = [],
  onChoisir,
}: {
  brouillon: string;
  commandes?: EntreeJeton[];
  mentions?: EntreeJeton[];
  onChoisir: (type: "/" | "@", entree: EntreeJeton, debut: number) => void;
}) {
  const t = useTextes(T_SAISIE);
  const [actif, setActif] = useState(0);
  const [ecarte, setEcarte] = useState<string | null>(null);
  const jeton = jetonEnCours(brouillon);
  const source = jeton?.type === "/" ? commandes : jeton?.type === "@" ? mentions : [];
  const liste = jeton
    ? source.filter((e) => e.nom.toLowerCase().replace(/^[/@]/, "").includes(jeton.requete))
    : [];
  const ouvert = Boolean(jeton) && source.length > 0 && ecarte !== brouillon;
  const curseur = Math.min(actif, Math.max(0, liste.length - 1));

  const choisir = (entree: EntreeJeton) => {
    if (!jeton) return;
    onChoisir(jeton.type, entree, jeton.debut);
    setActif(0);
  };

  /** Rend `true` si la touche a été prise par le menu. */
  const surTouche = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!ouvert) return false;
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && liste.length) {
      e.preventDefault();
      setActif((curseur + (e.key === "ArrowDown" ? 1 : liste.length - 1)) % liste.length);
      return true;
    }
    if (((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") && liste.length) {
      e.preventDefault();
      choisir(liste[curseur]);
      return true;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setEcarte(brouillon);
      return true;
    }
    return false;
  };

  const rendu = (
    <Volet
      ouvert={ouvert}
      sens="haut"
      role="listbox"
      aria-label={jeton?.type === "/" ? t.commandes : t.sources}
      style={{ position: "absolute", left: 0, right: 0, bottom: "calc(100% + 8px)", zIndex: 32, maxHeight: 300, overflowY: "auto", padding: 5, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 14, boxShadow: c.ombre }}
    >
      <ListeJeton liste={liste} curseur={curseur} setActif={setActif} choisir={choisir} vide={jeton?.requete ?? ""} />
    </Volet>
  );

  return { ouvert, surTouche, rendu, fermer: () => setEcarte(brouillon) };
}

function ListeJeton({
  liste,
  curseur,
  setActif,
  choisir,
  vide,
}: {
  liste: EntreeJeton[];
  curseur: number;
  setActif: (i: number) => void;
  choisir: (e: EntreeJeton) => void;
  vide: string;
}) {
  const lignes = useRef<(HTMLButtonElement | null)[]>([]);
  const lueur = useRef<HTMLSpanElement>(null);
  const t = useTextes(T_SAISIE);

  useLayoutEffect(() => {
    const ligne = lignes.current[curseur];
    const l = lueur.current;
    if (!l) return;
    if (!ligne) {
      l.style.opacity = "0";
      return;
    }
    l.style.top = `${ligne.offsetTop}px`;
    l.style.height = `${ligne.offsetHeight}px`;
    l.style.opacity = "1";
  }, [curseur, liste]);

  if (liste.length === 0) {
    return <div style={{ padding: "8px 10px", fontSize: 13, color: c.faint }}>{t.rienNeCorrespond(vide)}</div>;
  }
  return (
    <div style={{ position: "relative" }}>
      <span
        ref={lueur}
        aria-hidden
        style={{ position: "absolute", left: 0, right: 0, borderRadius: 9, background: c.blush, transition: "top 140ms cubic-bezier(.2,.7,.2,1), height 140ms ease, opacity 120ms ease", opacity: 0 }}
      />
      {liste.map((e, i) => (
        <button
          key={e.cle}
          ref={(el) => {
            lignes.current[i] = el;
          }}
          type="button"
          role="option"
          aria-selected={i === curseur}
          onMouseDown={(ev) => ev.preventDefault()}
          onPointerEnter={() => setActif(i)}
          onClick={() => choisir(e)}
          style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", border: "none", background: "transparent", color: c.ink, textAlign: "left", cursor: "pointer", fontSize: 14 }}
        >
          {e.icone ? <span aria-hidden style={{ width: 18, textAlign: "center", color: c.muted }}>{e.icone}</span> : null}
          <span style={{ fontFamily: e.nom.startsWith("/") ? f.mono : f.sans, fontSize: e.nom.startsWith("/") ? 13 : 14 }}>{e.nom}</span>
          {e.description ? <span style={{ marginLeft: "auto", fontSize: 12.5, color: c.faint, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.description}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* ─── La barre complète, pour PinBot ──────────────────────────────────── */

export function BarreDeSaisie({
  valeur,
  onChange,
  onEnvoyer,
  onArreter,
  occupe,
  placeholder,
  commandes,
  libelle,
  desactive,
  pied,
  onErreurDictee,
}: {
  valeur: string;
  onChange: (v: string) => void;
  onEnvoyer: () => void;
  onArreter?: () => void;
  occupe: boolean;
  placeholder: string;
  commandes?: (EntreeJeton & { texte: string })[];
  libelle: string;
  desactive?: boolean;
  /** Contenu à gauche de la rangée d'outils. */
  pied?: ReactNode;
  /** Présent, il ajoute la dictée et reçoit ses erreurs. */
  onErreurDictee?: (message: string) => void;
}) {
  const champ = useRef<HTMLTextAreaElement>(null);
  const t = useTextes(T_SAISIE);
  // La transcription revient quelques secondes après : elle doit s'ajouter
  // au texte tel qu'il est alors, pas tel qu'il était au début de la dictée.
  const dernier = useRef(valeur);
  useEffect(() => {
    dernier.current = valeur;
  }, [valeur]);
  useChampAuto(champ, valeur, 8);
  const menu = useMenuJeton({
    brouillon: valeur,
    commandes,
    onChoisir: (_type, entree, debut) => {
      const texte = commandes?.find((cmd) => cmd.cle === entree.cle)?.texte ?? "";
      onChange(`${valeur.slice(0, debut)}${texte}`);
      champ.current?.focus();
    },
  });
  const arme = valeur.trim().length > 0;

  return (
    <div style={{ position: "relative" }}>
      {menu.rendu}
      <div
        className="composeur-signature"
        onClick={() => champ.current?.focus()}
        style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 12px 10px 16px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 18, boxShadow: c.ombre }}
      >
        <textarea
          ref={champ}
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (menu.surTouche(e)) return;
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (arme) onEnvoyer();
            }
          }}
          rows={1}
          maxLength={8000}
          disabled={desactive}
          placeholder={placeholder}
          aria-label={libelle}
          style={{ width: "100%", background: "transparent", border: 0, outline: "none", resize: "none", color: c.ink, fontSize: 15.5, lineHeight: "24px", fontFamily: f.sans, padding: 0 }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: c.faint }}>{pied}</div>
          {onErreurDictee ? (
            <BoutonDictee
              disabled={desactive}
              onTexte={(texte) => {
                onChange(ajouterDictee(dernier.current, texte));
                champ.current?.focus();
              }}
              onErreur={onErreurDictee}
            />
          ) : null}
          <BoutonEnvoi
            arme={arme}
            occupe={occupe && !arme}
            disabled={desactive}
            onClick={() => (occupe && !arme ? onArreter?.() : arme ? onEnvoyer() : undefined)}
            libelle={occupe && !arme ? t.arreter : t.envoyer}
          />
        </div>
      </div>
    </div>
  );
}
