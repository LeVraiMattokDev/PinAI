"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Les quelques mouvements que PinAI s'autorise.
 *
 * Trois règles, et elles tiennent tout le fichier.
 *
 * 1. **Le mouvement accompagne, il n'annonce pas.** Rien n'attend une
 *    animation pour devenir lisible : un texte est lu même si l'animation ne
 *    se joue jamais, et rien n'apparaît plus tard que le contenu lui-même.
 * 2. **Court.** 0,2 à 0,4 s, quelques pixels. Au-delà, on remarque
 *    l'animation au lieu de remarquer le contenu, et on l'attend à la
 *    deuxième visite.
 * 3. **`prefers-reduced-motion` coupe tout.** Pas « réduit » : coupe. Les
 *    composants rendent alors leur contenu tel quel, sans transformation ni
 *    transition — ce réglage est posé par des gens que le mouvement rend
 *    malades.
 *
 * Tout est regroupé ici pour que ces règles soient tenues à un seul endroit,
 * et pour qu'un écran n'invente pas sa propre durée.
 */

/** Assez pour être perçu, trop court pour être attendu. */
const DOUX = { duration: 0.28, ease: [0.22, 0.61, 0.36, 1] } as const;

/**
 * Apparition au défilement.
 *
 * `once` est volontaire : rejouer l'animation à chaque passage transforme un
 * simple aller-retour dans la page en clignotement.
 */
export function Apparait({
  children,
  delai = 0,
  decalage = 14,
  style,
}: {
  children: ReactNode;
  /** Secondes. À n'utiliser que pour échelonner une série, jamais pour faire attendre. */
  delai?: number;
  /** Distance parcourue, en pixels. */
  decalage?: number;
  style?: React.CSSProperties;
}) {
  const sobre = useReducedMotion();
  if (sobre) return <div style={style}>{children}</div>;

  return (
    <motion.div
      style={style}
      initial={{ opacity: 0, y: decalage }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ ...DOUX, delay: delai }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Une série qui se pose l'une après l'autre.
 *
 * L'échelonnement est plafonné : sur une liste de trente lignes, un décalage
 * constant ferait attendre la dernière plusieurs secondes.
 */
export function Serie({
  children,
  pas = 0.06,
  maxDelai = 0.3,
  style,
}: {
  children: ReactNode[];
  pas?: number;
  maxDelai?: number;
  style?: React.CSSProperties;
}) {
  return (
    <>
      {children.map((enfant, rang) => (
        <Apparait
          key={rang}
          delai={Math.min(rang * pas, maxDelai)}
          style={style}
        >
          {enfant}
        </Apparait>
      ))}
    </>
  );
}

/**
 * Changement de contenu au même endroit : onglets de la console, panneaux.
 *
 * Le `key` est ce qui déclenche la transition ; sans lui React réutilise le
 * nœud et rien ne se passe.
 */
export function Bascule({
  cle,
  children,
}: {
  cle: string;
  children: ReactNode;
}) {
  const sobre = useReducedMotion();
  if (sobre) return <>{children}</>;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={cle}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Un nombre qui monte jusqu'à sa valeur.
 *
 * Réservé aux tuiles de la console. Le texte final est rendu immédiatement
 * dans le DOM — l'animation ne porte que sur ce qui est affiché — pour qu'un
 * lecteur d'écran lise la valeur et non le défilé.
 */
export function Compteur({
  valeur,
  rendu,
}: {
  valeur: number;
  rendu: (v: number) => string;
}) {
  const sobre = useReducedMotion();
  if (sobre || valeur === 0) return <>{rendu(valeur)}</>;

  return (
    <motion.span
      aria-label={rendu(valeur)}
      initial={{ opacity: 0.35 }}
      animate={{ opacity: 1 }}
      transition={DOUX}
    >
      {rendu(valeur)}
    </motion.span>
  );
}
