"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Les effets de la maquette Graphite, inspirés de la collection React Bits.
 *
 * Deux familles. Les effets de **texte** rendent leur propre contenu. Les
 * effets de **surface** (halo, inclinaison, aimant, reflet, étincelles) ne
 * rendent qu'un nœud vide et s'accrochent au premier parent qui porte leur
 * attribut (`data-spot`, `data-tilt`…) : le parent peut ainsi rester un
 * composant serveur, et la page d'accueil n'hydrate que ces petits nœuds.
 *
 * Comme dans `anim.tsx`, `prefers-reduced-motion` coupe tout : le texte est
 * rendu tel quel et les surfaces ne s'abonnent à rien.
 *
 * Les images-clés vivent dans `globals.css`, sous le préfixe `pfx-`.
 */

/** Nœud vide par lequel un effet de surface retrouve son parent. */
const fantome = {
  position: "absolute",
  width: 0,
  height: 0,
  overflow: "hidden",
  pointerEvents: "none",
} as const;

/** Un pointeur fin : sur écran tactile, survol et aimant n'ont pas de sens. */
function pointeurFin() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/* ─── Texte ──────────────────────────────────────────────────────────── */

/** Titre qui se pose mot par mot, depuis un flou. */
export function TexteFlou({ texte, pas = 90 }: { texte: string; pas?: number }) {
  const sobre = useReducedMotion();
  const [pose, setPose] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPose(true), 80);
    return () => clearTimeout(t);
  }, []);
  // `*mot*` passe en italique : l'accent éditorial du titre, sans balisage
  // dans le texte, qui reste une simple chaîne dans documents.ts.
  const mots = texte.split(" ").map((brut) => {
    const italique = /^\*.+\*[,.!?:;]?$/.test(brut);
    return { mot: italique ? brut.replace(/\*/g, "") : brut, italique };
  });
  if (sobre) {
    return (
      <>
        {mots.map(({ mot, italique }, i) => (
          <span key={i} style={italique ? { fontStyle: "italic" } : undefined}>
            {mot + (i < mots.length - 1 ? " " : "")}
          </span>
        ))}
      </>
    );
  }

  return (
    <>
      {mots.map(({ mot, italique }, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            whiteSpace: "pre",
            fontStyle: italique ? "italic" : undefined,
            transition: `filter .8s ease ${i * pas}ms, opacity .8s ease ${i * pas}ms, transform .8s cubic-bezier(.2,.7,.2,1) ${i * pas}ms`,
            filter: pose ? "blur(0)" : "blur(12px)",
            opacity: pose ? 1 : 0,
            transform: pose ? "none" : "translateY(-14px)",
          }}
        >
          {mot + (i < mots.length - 1 ? " " : "")}
        </span>
      ))}
    </>
  );
}

/** Reflet qui balaie le texte en boucle. */
export function TexteBrillant({
  texte,
  base,
  eclat = "#ffffff",
  duree = 3,
}: {
  texte: string;
  base: string;
  eclat?: string;
  duree?: number;
}) {
  const sobre = useReducedMotion();
  if (sobre) return <span style={{ color: base }}>{texte}</span>;
  return (
    <span
      style={{
        color: "transparent",
        backgroundImage: `linear-gradient(110deg, ${base} 40%, ${eclat} 50%, ${base} 60%)`,
        backgroundSize: "200% 100%",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        animation: `pfx-shine ${duree}s linear infinite`,
      }}
    >
      {texte}
    </span>
  );
}

/**
 * Mot qui change en boucle au milieu d'une phrase.
 *
 * Un lecteur d'écran lirait chaque changement, ou un seul mot pris au hasard :
 * il reçoit donc la liste entière, une fois, et la rotation lui est cachée.
 */
export function MotTournant({
  mots,
  couleur,
  intervalle = 2200,
}: {
  mots: string[];
  couleur: string;
  intervalle?: number;
}) {
  const sobre = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (sobre || mots.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % mots.length), intervalle);
    return () => clearInterval(t);
  }, [sobre, mots.length, intervalle]);
  if (mots.length === 0) return null;

  return (
    <>
      <span className="sr-only">{mots.join(", ")}</span>
      <span
        aria-hidden
        style={{
          display: "inline-flex",
          overflow: "hidden",
          verticalAlign: "bottom",
          paddingBottom: "0.08em",
        }}
      >
        <span
          key={i}
          style={{
            display: "inline-block",
            color: couleur,
            animation: sobre ? undefined : "pfx-in .55s cubic-bezier(.2,.7,.2,1) both",
          }}
        >
          {mots[i]}
        </span>
      </span>
    </>
  );
}

const SIGNES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*";

/**
 * Surtitre qui se déchiffre à l'arrivée et au survol.
 *
 * Le texte réel reste dans l'arbre d'accessibilité ; seul le défilé de
 * caractères, qui n'a aucun sens lu à voix haute, en est retiré.
 */
export function TexteDechiffre({ texte, vitesse = 35 }: { texte: string; vitesse?: number }) {
  const sobre = useReducedMotion();
  const [affiche, setAffiche] = useState(texte);
  const minuterie = useRef<ReturnType<typeof setInterval> | null>(null);

  const lance = () => {
    if (sobre) return;
    if (minuterie.current) clearInterval(minuterie.current);
    let n = 0;
    minuterie.current = setInterval(() => {
      n += 1;
      const montres = Math.floor(n / 2);
      setAffiche(
        texte
          .split("")
          .map((ch, k) =>
            ch === " " || k < montres ? ch : SIGNES[Math.floor(Math.random() * SIGNES.length)]
          )
          .join("")
      );
      if (montres >= texte.length && minuterie.current) clearInterval(minuterie.current);
    }, vitesse);
  };

  useEffect(() => {
    lance();
    return () => {
      if (minuterie.current) clearInterval(minuterie.current);
    };
    // `lance` est recréée à chaque rendu ; seul le texte doit relancer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texte, sobre]);

  return (
    <span aria-label={texte} onMouseEnter={lance} style={{ fontVariantNumeric: "tabular-nums" }}>
      <span aria-hidden>{affiche}</span>
    </span>
  );
}

/** Trois points qui sautent, pendant qu'une réponse se prépare. */
export function PointsDeSaisie({ couleur }: { couleur: string }) {
  return (
    <span aria-hidden style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="pfx-point"
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: couleur,
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </span>
  );
}

/* ─── Surfaces ───────────────────────────────────────────────────────── */

/** Bordure parcourue par deux lueurs, autour du champ de saisie du héros. */
export function BordureEtoilee({
  children,
  couleur,
  anneau,
  rayon = 22,
  duree = "7s",
}: {
  children: ReactNode;
  couleur: string;
  anneau: string;
  rayon?: number;
  duree?: string;
}) {
  const sobre = useReducedMotion();
  const lueur = (bas: boolean) =>
    ({
      position: "absolute",
      width: "300%",
      height: "50%",
      opacity: 0.7,
      borderRadius: "50%",
      background: `radial-gradient(circle, ${couleur}, transparent 10%)`,
      animation: `${bas ? "pfx-star-b" : "pfx-star-t"} ${duree} linear infinite alternate`,
      zIndex: 0,
      ...(bas ? { right: "-250%", bottom: -12 } : { left: "-250%", top: -12 }),
    }) as const;

  return (
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        padding: 1,
        background: anneau,
        borderRadius: rayon + 1,
        width: "100%",
      }}
    >
      {sobre ? null : (
        <>
          <div aria-hidden style={lueur(true)} />
          <div aria-hidden style={lueur(false)} />
        </>
      )}
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}

/** Halo qui suit le curseur dans le parent `[data-spot]`. */
export function Halo({
  couleur = "rgba(236,235,232,0.07)",
  taille = 420,
}: {
  couleur?: string;
  taille?: number;
}) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const hote = el?.closest<HTMLElement>("[data-spot]");
    if (!el || !hote || sobre || !pointeurFin()) return;
    const bouge = (e: MouseEvent) => {
      const r = hote.getBoundingClientRect();
      el.style.background = `radial-gradient(${taille}px circle at ${e.clientX - r.left}px ${e.clientY - r.top}px, ${couleur}, transparent 70%)`;
      el.style.opacity = "1";
    };
    const sort = () => {
      el.style.opacity = "0";
    };
    hote.addEventListener("mousemove", bouge);
    hote.addEventListener("mouseleave", sort);
    return () => {
      hote.removeEventListener("mousemove", bouge);
      hote.removeEventListener("mouseleave", sort);
    };
  }, [couleur, taille, sobre]);

  return (
    <span
      ref={ref}
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: 0,
        transition: "opacity .35s ease",
        borderRadius: "inherit",
        zIndex: 0,
      }}
    />
  );
}

/** Inclinaison en perspective de la carte `[data-tilt]`. */
export function Inclinaison({ max = 7, echelle = 1.02 }: { max?: number; echelle?: number }) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hote = ref.current?.closest<HTMLElement>("[data-tilt]");
    if (!hote || sobre || !pointeurFin()) return;
    hote.style.transition = "transform .3s ease";
    const bouge = (e: MouseEvent) => {
      const r = hote.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      hote.style.transform = `perspective(900px) rotateX(${-py * max * 2}deg) rotateY(${px * max * 2}deg) scale(${echelle})`;
    };
    const sort = () => {
      hote.style.transform = "";
    };
    hote.addEventListener("mousemove", bouge);
    hote.addEventListener("mouseleave", sort);
    return () => {
      hote.removeEventListener("mousemove", bouge);
      hote.removeEventListener("mouseleave", sort);
      hote.style.transform = "";
    };
  }, [max, echelle, sobre]);
  return <span ref={ref} aria-hidden style={fantome} />;
}

/** Attraction du bouton `[data-magnet]` vers le curseur qui s'en approche. */
export function Aimant({ force = 3, marge = 60 }: { force?: number; marge?: number }) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hote = ref.current?.closest<HTMLElement>("[data-magnet]");
    if (!hote || sobre || !pointeurFin()) return;
    hote.style.transition = "transform .35s cubic-bezier(.2,.7,.2,1)";
    const bouge = (e: MouseEvent) => {
      const r = hote.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const proche = Math.abs(dx) < r.width / 2 + marge && Math.abs(dy) < r.height / 2 + marge;
      hote.style.transform = proche ? `translate(${dx / force}px, ${dy / force}px)` : "";
    };
    window.addEventListener("mousemove", bouge, { passive: true });
    return () => {
      window.removeEventListener("mousemove", bouge);
      hote.style.transform = "";
    };
  }, [force, marge, sobre]);
  return <span ref={ref} aria-hidden style={fantome} />;
}

/** Reflet qui traverse le bouton `[data-glare]` à l'entrée du curseur. */
export function Reflet({ couleur = "rgba(255,255,255,0.95)" }: { couleur?: string }) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const hote = el?.closest<HTMLElement>("[data-glare]");
    if (!el || !hote || sobre) return;
    const entre = () => {
      el.style.transition = "none";
      el.style.backgroundPosition = "-120% 0";
      requestAnimationFrame(() => {
        el.style.transition = "background-position .75s ease";
        el.style.backgroundPosition = "120% 0";
      });
    };
    hote.addEventListener("mouseenter", entre);
    return () => hote.removeEventListener("mouseenter", entre);
  }, [sobre]);
  return (
    <span
      ref={ref}
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        borderRadius: "inherit",
        backgroundImage: `linear-gradient(-45deg, transparent 40%, ${couleur} 50%, transparent 60%)`,
        backgroundSize: "250% 100%",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "-120% 0",
      }}
    />
  );
}

/** Étincelles au clic dans le parent `[data-spark]`. */
export function Etincelles({
  couleur,
  nombre = 8,
  rayon = 22,
}: {
  couleur: string;
  nombre?: number;
  rayon?: number;
}) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const toile = ref.current;
    const hote = toile?.closest<HTMLElement>("[data-spark]");
    const ctx = toile?.getContext("2d");
    if (!toile || !hote || !ctx || sobre) return;

    type Etincelle = { x: number; y: number; a: number; t: number };
    let etincelles: Etincelle[] = [];
    let image = 0;
    const dimensionne = () => {
      toile.width = hote.offsetWidth;
      toile.height = hote.offsetHeight;
    };
    dimensionne();
    const ro = new ResizeObserver(dimensionne);
    ro.observe(hote);

    const dessine = (t: number) => {
      ctx.clearRect(0, 0, toile.width, toile.height);
      etincelles = etincelles.filter((s) => {
        const p = (t - s.t) / 450;
        if (p >= 1) return false;
        const e = p * (2 - p);
        const d = e * rayon;
        const long = 10 * (1 - e);
        ctx.strokeStyle = couleur;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x + d * Math.cos(s.a), s.y + d * Math.sin(s.a));
        ctx.lineTo(s.x + (d + long) * Math.cos(s.a), s.y + (d + long) * Math.sin(s.a));
        ctx.stroke();
        return true;
      });
      image = etincelles.length ? requestAnimationFrame(dessine) : 0;
    };
    const clic = (e: MouseEvent) => {
      const r = hote.getBoundingClientRect();
      const maintenant = performance.now();
      for (let i = 0; i < nombre; i++) {
        etincelles.push({
          x: e.clientX - r.left,
          y: e.clientY - r.top,
          a: (2 * Math.PI * i) / nombre,
          t: maintenant,
        });
      }
      if (!image) image = requestAnimationFrame(dessine);
    };
    hote.addEventListener("click", clic);
    return () => {
      hote.removeEventListener("click", clic);
      ro.disconnect();
      cancelAnimationFrame(image);
    };
  }, [couleur, nombre, rayon, sobre]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none", zIndex: 60 }}
    />
  );
}

/**
 * Grille de points qui s'allume autour du curseur, en fond du héros.
 *
 * Dessinée une fois au repos : on ne relance l'animation que tant que le
 * halo rattrape le curseur, pour ne pas tenir un `requestAnimationFrame`
 * ouvert sur une page immobile.
 */
export function GrilleDePoints({
  point,
  actif,
  pas = 30,
  taille = 2,
  portee = 160,
}: {
  point: string;
  actif: string;
  pas?: number;
  taille?: number;
  portee?: number;
}) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const toile = ref.current;
    const hote = toile?.closest<HTMLElement>("[data-bg]");
    const ctx = toile?.getContext("2d");
    if (!toile || !hote || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const A = rgb(point);
    const B = rgb(actif);
    let W = 0;
    let H = 0;
    let mx = -9999;
    let my = -9999;
    const cur = { x: -9999, y: -9999 };
    let image = 0;

    const dimensionne = () => {
      W = hote.offsetWidth;
      H = hote.offsetHeight;
      toile.width = W * dpr;
      toile.height = H * dpr;
      toile.style.width = `${W}px`;
      toile.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const dessine = () => {
      cur.x += (mx - cur.x) * 0.15;
      cur.y += (my - cur.y) * 0.15;
      ctx.clearRect(0, 0, W, H);
      for (let x = pas / 2; x < W; x += pas) {
        for (let y = pas / 2; y < H; y += pas) {
          const k = Math.max(0, 1 - Math.hypot(x - cur.x, y - cur.y) / portee);
          const [r, g, b] = A.map((v, i) => Math.round(v + (B[i] - v) * k * 0.85));
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          ctx.arc(x, y, taille + k * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      image =
        Math.abs(mx - cur.x) + Math.abs(my - cur.y) > 0.5 ? requestAnimationFrame(dessine) : 0;
    };
    const relance = () => {
      if (!image) image = requestAnimationFrame(dessine);
    };
    const bouge = (e: MouseEvent) => {
      const r = hote.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      relance();
    };
    const sort = () => {
      mx = my = cur.x = cur.y = -9999;
      relance();
    };

    dimensionne();
    dessine();
    const ro = new ResizeObserver(() => {
      dimensionne();
      dessine();
    });
    ro.observe(hote);
    const vivant = !sobre && pointeurFin();
    if (vivant) {
      hote.addEventListener("mousemove", bouge);
      hote.addEventListener("mouseleave", sort);
    }
    return () => {
      ro.disconnect();
      cancelAnimationFrame(image);
      hote.removeEventListener("mousemove", bouge);
      hote.removeEventListener("mouseleave", sort);
    };
  }, [point, actif, pas, taille, portee, sobre]);

  const masque = "radial-gradient(ellipse 70% 75% at 50% 45%, #000 30%, transparent 85%)";
  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        zIndex: -1,
        pointerEvents: "none",
        WebkitMaskImage: masque,
        maskImage: masque,
      }}
    />
  );
}

/**
 * Titre dont les mots s'allument à mesure qu'on le fait défiler vers le
 * centre de l'écran.
 *
 * Tout le texte est dans le DOM dès le départ, simplement estompé : rien
 * n'attend le défilement pour exister, seule sa luminosité en dépend.
 */
export function TexteAuDefilement({ texte }: { texte: string }) {
  const sobre = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [avance, setAvance] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el || sobre) return;
    let image = 0;
    const mesure = () => {
      image = 0;
      const r = el.getBoundingClientRect();
      const h = window.innerHeight;
      // De l'entrée par le bas (0) jusqu'aux deux tiers de l'écran (1).
      setAvance(Math.min(1, Math.max(0, (h - r.top) / (h * 0.55))));
    };
    const planifie = () => {
      if (!image) image = requestAnimationFrame(mesure);
    };
    mesure();
    window.addEventListener("scroll", planifie, { passive: true });
    window.addEventListener("resize", planifie);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("scroll", planifie);
      window.removeEventListener("resize", planifie);
    };
  }, [sobre]);

  if (sobre) return <>{texte}</>;
  const mots = texte.split(" ");
  return (
    <span ref={ref}>
      {mots.map((mot, i) => (
        <span
          key={i}
          style={{
            opacity: avance * mots.length > i ? 1 : 0.18,
            transition: "opacity .35s ease",
          }}
        >
          {mot + (i < mots.length - 1 ? " " : "")}
        </span>
      ))}
    </span>
  );
}
