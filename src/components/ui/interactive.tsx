"use client";

import Link from "next/link";
import { CSSProperties, useState } from "react";

/**
 * Les maquettes Claude Design expriment le survol et l'appui via des attributs
 * `style-hover` / `style-active`. React n'a pas d'équivalent, donc on reproduit
 * le comportement avec un état local — un composant par balise pour garder un
 * typage correct sur les props natives.
 *
 * Le clavier partage l'état de survol : sans cela, les ~130 boutons et liens
 * bâtis sur ce hook n'auraient aucun retour visuel à la tabulation, alors que
 * la souris en a un. On se cale sur `:focus-visible` plutôt que sur `focus`
 * pour ne pas laisser un bouton allumé après un simple clic.
 */
function useInteractive(
  base: CSSProperties | undefined,
  hover: CSSProperties | undefined,
  active: CSSProperties | undefined
) {
  const [isHover, setHover] = useState(false);
  const [isFocus, setFocus] = useState(false);
  const [isActive, setActive] = useState(false);

  return {
    style: {
      ...base,
      ...(isHover || isFocus ? hover : null),
      ...(isActive ? active : null),
    } as CSSProperties,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => {
      setHover(false);
      setActive(false);
    },
    onFocus: (e: { currentTarget: Element }) => {
      // `:focus-visible` n'est vrai qu'au clavier (ou saisie) : un clic souris
      // ne doit pas figer le style de survol une fois le pointeur parti.
      if (e.currentTarget.matches?.(":focus-visible")) setFocus(true);
    },
    onBlur: () => {
      setFocus(false);
      setActive(false);
    },
    onMouseDown: () => active && setActive(true),
    onMouseUp: () => setActive(false),
  };
}

type Interactive = { hover?: CSSProperties; active?: CSSProperties };

/**
 * Chaîne le gestionnaire du hook avec celui éventuellement fourni par
 * l'appelant : `{...i}` étant étalé après `{...props}`, il l'écraserait sinon.
 */
function chaine<E>(
  duHook: (e: E) => void,
  deLAppelant: ((e: E) => void) | undefined
) {
  if (!deLAppelant) return duHook;
  return (e: E) => {
    duHook(e);
    deLAppelant(e);
  };
}

function fusionne<
  P extends {
    onMouseEnter?: (e: never) => void;
    onMouseLeave?: (e: never) => void;
    onFocus?: (e: never) => void;
    onBlur?: (e: never) => void;
    onMouseDown?: (e: never) => void;
    onMouseUp?: (e: never) => void;
  },
>(props: P, i: ReturnType<typeof useInteractive>) {
  return {
    ...i,
    onMouseEnter: chaine(i.onMouseEnter, props.onMouseEnter),
    onMouseLeave: chaine(i.onMouseLeave, props.onMouseLeave),
    onFocus: chaine(i.onFocus, props.onFocus),
    onBlur: chaine(i.onBlur, props.onBlur),
    onMouseDown: chaine(i.onMouseDown, props.onMouseDown),
    onMouseUp: chaine(i.onMouseUp, props.onMouseUp),
  };
}

export function HButton({
  hover,
  active,
  style,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <button type="button" {...props} {...fusionne(props, i)} />;
}

export function HDiv({
  hover,
  active,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <div {...props} {...fusionne(props, i)} />;
}

export function HLink({
  hover,
  active,
  style,
  ...props
}: React.ComponentProps<typeof Link> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <Link {...props} {...fusionne(props, i)} />;
}

/** Ancre externe ou inerte (href="#") : pas de routage Next. */
export function HAnchor({
  hover,
  active,
  style,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <a {...props} {...fusionne(props, i)} />;
}
