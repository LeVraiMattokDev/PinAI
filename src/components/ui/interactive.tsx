"use client";

import Link from "next/link";
import { CSSProperties, useState } from "react";

/**
 * Les maquettes Claude Design expriment le survol et l'appui via des attributs
 * `style-hover` / `style-active`. React n'a pas d'équivalent, donc on reproduit
 * le comportement avec un état local — un composant par balise pour garder un
 * typage correct sur les props natives.
 */
function useInteractive(
  base: CSSProperties | undefined,
  hover: CSSProperties | undefined,
  active: CSSProperties | undefined
) {
  const [isHover, setHover] = useState(false);
  const [isActive, setActive] = useState(false);

  return {
    style: {
      ...base,
      ...(isHover ? hover : null),
      ...(isActive ? active : null),
    } as CSSProperties,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => {
      setHover(false);
      setActive(false);
    },
    onMouseDown: () => active && setActive(true),
    onMouseUp: () => setActive(false),
  };
}

type Interactive = { hover?: CSSProperties; active?: CSSProperties };

export function HButton({
  hover,
  active,
  style,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <button type="button" {...props} {...i} />;
}

export function HDiv({
  hover,
  active,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <div {...props} {...i} />;
}

export function HLink({
  hover,
  active,
  style,
  ...props
}: React.ComponentProps<typeof Link> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <Link {...props} {...i} />;
}

/** Ancre externe ou inerte (href="#") : pas de routage Next. */
export function HAnchor({
  hover,
  active,
  style,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & Interactive) {
  const i = useInteractive(style, hover, active);
  return <a {...props} {...i} />;
}
