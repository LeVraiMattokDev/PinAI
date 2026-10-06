"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { c } from "@/lib/theme";

/**
 * Menus déroulants de l'interface.
 *
 * Deux pièces. `Volet` n'est que l'apparition animée d'un panneau flottant :
 * les listes déjà écrites (choix d'assistant, d'effort) s'en habillent sans
 * changer de logique. `Menu` est un menu complet — bouton, liste d'actions,
 * clavier, clic extérieur — pour regrouper ce qui encombrait les barres.
 *
 * Même règle que `anim.tsx` : court, et `prefers-reduced-motion` coupe le
 * mouvement sans retarder l'affichage.
 */

type Sens = "bas" | "haut";

/** Panneau flottant qui s'ouvre depuis son bouton, et s'en va de même. */
export function Volet({
  ouvert,
  sens = "bas",
  style,
  className,
  role,
  id,
  children,
  "aria-labelledby": etiquette,
  "aria-label": nom,
}: {
  ouvert: boolean;
  sens?: Sens;
  style?: CSSProperties;
  className?: string;
  role?: string;
  id?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  const sobre = useReducedMotion();
  const decalage = sens === "bas" ? -6 : 6;
  return (
    <AnimatePresence>
      {ouvert ? (
        <motion.div
          id={id}
          role={role}
          aria-labelledby={etiquette}
          aria-label={nom}
          className={className}
          style={{ transformOrigin: sens === "bas" ? "top" : "bottom", ...style }}
          initial={sobre ? false : { opacity: 0, y: decalage, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={sobre ? { opacity: 0, pointerEvents: "none", transition: { duration: 0 } } : { opacity: 0, y: decalage, scale: 0.97, pointerEvents: "none" }}
          transition={{ duration: 0.16, ease: [0.22, 0.61, 0.36, 1] }}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export type EntreeMenu =
  | {
      libelle: string;
      href?: string;
      onSelect?: () => void;
      icone?: ReactNode;
      /** Texte secondaire, sous le libellé. */
      aide?: string;
      /** Action destructrice : rouge, et séparée du reste. */
      danger?: boolean;
      /** Lien externe : nouvel onglet. */
      externe?: boolean;
    }
  | { separateur: true }
  | { titre: string };

/**
 * Bouton qui ouvre une liste d'actions.
 *
 * Clavier : Entrée ou flèche bas ouvre et se place sur la première entrée,
 * les flèches parcourent, Échap referme et rend le focus au bouton. Un clic
 * hors du menu le referme sans rien déclencher.
 */
export function Menu({
  declencheur,
  entrees,
  etiquette,
  sens = "bas",
  alignement = "gauche",
  largeur = 220,
  styleBouton,
  styleBoutonOuvert,
}: {
  declencheur: ReactNode | ((ouvert: boolean) => ReactNode);
  entrees: EntreeMenu[];
  /** Nom accessible du bouton, quand son contenu n'en est pas un. */
  etiquette?: string;
  sens?: Sens;
  alignement?: "gauche" | "droite";
  largeur?: number;
  styleBouton?: CSSProperties;
  styleBoutonOuvert?: CSSProperties;
}) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const idListe = useId();
  const idBouton = useId();

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouvert]);

  const elements = () =>
    Array.from(
      racine.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
    );

  const focalise = (rang: number) => {
    const liste = elements();
    if (liste.length === 0) return;
    liste[(rang + liste.length) % liste.length]?.focus();
  };

  const ferme = (rendreLeFocus: boolean) => {
    setOuvert(false);
    if (rendreLeFocus) bouton.current?.focus();
  };

  const surClavier = (e: React.KeyboardEvent) => {
    const liste = elements();
    const actuel = liste.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      ferme(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!ouvert) {
        setOuvert(true);
        requestAnimationFrame(() => focalise(0));
      } else focalise(actuel + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (ouvert) focalise(actuel - 1);
    } else if (e.key === "Home" && ouvert) {
      e.preventDefault();
      focalise(0);
    } else if (e.key === "End" && ouvert) {
      e.preventDefault();
      focalise(liste.length - 1);
    } else if (e.key === "Tab" && ouvert) {
      setOuvert(false);
    }
  };

  const styleEntree: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "transparent",
    color: c.ink,
    fontSize: 14,
    textAlign: "left",
    cursor: "pointer",
    textDecoration: "none",
  };

  return (
    <div ref={racine} onKeyDown={surClavier} style={{ position: "relative" }}>
      <button
        ref={bouton}
        id={idBouton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? idListe : undefined}
        aria-label={etiquette}
        onClick={() => setOuvert((v) => !v)}
        style={{
          cursor: "pointer",
          ...styleBouton,
          ...(ouvert ? styleBoutonOuvert : null),
        }}
      >
        {typeof declencheur === "function" ? declencheur(ouvert) : declencheur}
      </button>

      <Volet
        ouvert={ouvert}
        sens={sens}
        id={idListe}
        role="menu"
        aria-labelledby={idBouton}
        className="menu-volet"
        style={{
          position: "absolute",
          zIndex: 50,
          [sens === "bas" ? "top" : "bottom"]: "calc(100% + 8px)",
          [alignement === "gauche" ? "left" : "right"]: 0,
          width: largeur,
          display: "flex",
          flexDirection: "column",
          gap: 1,
          padding: 5,
          background: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 12,
          boxShadow: c.ombre,
        }}
      >
        {entrees.map((entree, i) => {
          if ("separateur" in entree) {
            return (
              <div
                key={`s${i}`}
                role="separator"
                style={{ height: 1, margin: "4px 6px", background: c.edge }}
              />
            );
          }
          if ("titre" in entree) {
            return (
              <div
                key={`t${i}`}
                style={{
                  padding: "8px 10px 4px",
                  fontSize: 11.5,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: c.faint,
                }}
              >
                {entree.titre}
              </div>
            );
          }
          const contenu = (
            <>
              {entree.icone ? (
                <span aria-hidden style={{ width: 18, flex: "none", textAlign: "center", color: c.muted }}>
                  {entree.icone}
                </span>
              ) : null}
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span>{entree.libelle}</span>
                {entree.aide ? (
                  <span style={{ fontSize: 12, color: c.faint, lineHeight: 1.35 }}>{entree.aide}</span>
                ) : null}
              </span>
            </>
          );
          const style = { ...styleEntree, color: entree.danger ? c.red : c.ink };
          if (entree.href) {
            return entree.externe ? (
              <a
                key={entree.libelle}
                role="menuitem"
                tabIndex={-1}
                href={entree.href}
                target="_blank"
                rel="noreferrer"
                className="menu-entree"
                style={style}
                onClick={() => setOuvert(false)}
              >
                {contenu}
              </a>
            ) : (
              <Link
                key={entree.libelle}
                role="menuitem"
                tabIndex={-1}
                href={entree.href}
                className="menu-entree"
                style={style}
                onClick={() => setOuvert(false)}
              >
                {contenu}
              </Link>
            );
          }
          return (
            <button
              key={entree.libelle}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-entree"
              style={style}
              onClick={() => {
                setOuvert(false);
                entree.onSelect?.();
              }}
            >
              {contenu}
            </button>
          );
        })}
      </Volet>
    </div>
  );
}

/** Chevron des déclencheurs, qui se retourne à l'ouverture. */
export function Chevron({ ouvert, taille = 12 }: { ouvert: boolean; taille?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{
        flex: "none",
        transform: ouvert ? "rotate(180deg)" : undefined,
        transition: "transform 160ms ease",
      }}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
