"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react";
import { c } from "@/lib/theme";

/**
 * L'interrupteur de PinAI : le bouton se tire, se lance d'une pichenette, et
 * s'étire selon sa vitesse avant de s'écraser contre la butée.
 *
 * Adapté de SquishSwitch (React Bits) : mêmes ressorts, mais en style en
 * ligne sur les jetons du thème, et un seul composant là où chaque écran
 * dessinait le sien à la main. Mouvement réduit : le bouton saute, sans
 * étirement.
 */

const RESSORT_FLUX = { stiffness: 320, damping: 40, mass: 0.6 };
const RESSORT_GONFLE = { stiffness: 520, damping: 34, mass: 0.6 };
const ETIREMENT_MAX = 0.4;
const VITESSE_ETIREMENT = 600;

const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function Interrupteur({
  actif,
  onChange,
  libelle,
  desactive = false,
  largeur = 44,
  hauteur = 25,
}: {
  actif: boolean;
  onChange: (actif: boolean) => void;
  /** Lu par les lecteurs d'écran : l'interrupteur n'a pas de texte visible. */
  libelle: string;
  desactive?: boolean;
  largeur?: number;
  hauteur?: number;
}) {
  const sobre = useReducedMotion();
  const marge = Math.max(3, Math.round(hauteur * 0.12));
  const bouton = hauteur - marge * 2;
  const min = marge;
  const max = largeur - marge - bouton;
  const milieu = (min + max) / 2;

  const [tenu, setTenu] = useState(false);
  const etat = useRef(actif);
  useEffect(() => {
    etat.current = actif;
  }, [actif]);
  const prise = useRef<{ id: number; ecart: number | null; bouge: boolean; depart: number; initial: boolean; seuil: number } | null>(null);
  const ignorerClic = useRef(false);
  const piste = useRef<HTMLSpanElement>(null);

  const x = useMotionValue(actif ? max : min);
  const flux = useSpring(useVelocity(x), RESSORT_FLUX);
  const gonfle = useSpring(1, RESSORT_GONFLE);
  const etire = (v: number) => 1 + (sobre ? 0 : Math.min(ETIREMENT_MAX, Math.abs(v) / VITESSE_ETIREMENT) * 0.36);
  const echelleX = useTransform([flux, gonfle], ([v, h]: number[]) => etire(v) * h);
  const echelleY = useTransform([flux, gonfle], ([v, h]: number[]) => h / etire(v));

  const basculer = (suivant: boolean) => {
    if (suivant === etat.current) return;
    etat.current = suivant;
    onChange(suivant);
  };

  useEffect(() => {
    if (tenu) return;
    const cible = actif ? max : min;
    if (sobre) {
      x.jump(cible);
      return;
    }
    const anim = animate(x, cible, { type: "spring", stiffness: 170, damping: 21.5, mass: 0.9, restDelta: 0.001 });
    return () => anim.stop();
  }, [actif, tenu, min, max, sobre, x]);

  const xLocal = (clientX: number) => {
    const el = piste.current;
    return el ? clientX - el.getBoundingClientRect().left : 0;
  };

  const relacher = (e: { pointerId: number; currentTarget: HTMLButtonElement }, annule: boolean) => {
    const p = prise.current;
    if (!p || p.id !== e.pointerId) return;
    prise.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (annule) basculer(p.initial);
    else if (!p.bouge) basculer(!etat.current);
    ignorerClic.current = true;
    setTimeout(() => {
      ignorerClic.current = false;
    }, 0);
    setTenu(false);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      aria-label={libelle}
      aria-disabled={desactive || undefined}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (desactive || prise.current || e.button !== 0) return;
        prise.current = { id: e.pointerId, ecart: null, bouge: false, depart: e.clientX, initial: etat.current, seuil: e.pointerType === "touch" ? 8 : 4 };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        setTenu(true);
      }}
      onPointerMove={(e) => {
        const p = prise.current;
        if (!p || p.id !== e.pointerId) return;
        const lx = xLocal(e.clientX);
        if (p.ecart === null) {
          p.ecart = lx - x.get();
          return;
        }
        if (!p.bouge && Math.abs(e.clientX - p.depart) > p.seuil) p.bouge = true;
        if (!p.bouge) return;
        const nx = borne(lx - p.ecart, min, max);
        x.set(nx);
        basculer(nx > milieu);
      }}
      onPointerUp={(e) => relacher(e, false)}
      onPointerCancel={(e) => relacher(e, true)}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !desactive) gonfle.set(1.04);
      }}
      onPointerLeave={() => gonfle.set(1)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && prise.current) relacher({ pointerId: prise.current.id, currentTarget: e.currentTarget }, true);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (ignorerClic.current) {
          ignorerClic.current = false;
          return;
        }
        if (!desactive) basculer(!etat.current);
      }}
      style={{
        position: "relative",
        flex: "none",
        padding: 0,
        border: 0,
        background: "none",
        cursor: desactive ? "not-allowed" : tenu ? "grabbing" : "pointer",
        opacity: desactive ? 0.5 : 1,
        touchAction: "pan-y",
        userSelect: "none",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <span
        ref={piste}
        style={{
          position: "relative",
          display: "block",
          width: largeur,
          height: hauteur,
          borderRadius: hauteur / 2,
          background: actif ? c.ink : c.clay,
          border: `1px solid ${actif ? c.ink : c.edge}`,
          boxSizing: "border-box",
          transition: "background-color 320ms ease, border-color 320ms ease",
        }}
      >
        <motion.span
          aria-hidden
          style={{
            position: "absolute",
            top: marge - 1,
            left: -1,
            width: bouton,
            height: bouton,
            borderRadius: "50%",
            background: actif ? c.card : c.muted,
            x,
            scaleX: echelleX,
            scaleY: echelleY,
            transition: "background-color 320ms ease",
          }}
        />
      </span>
    </button>
  );
}
