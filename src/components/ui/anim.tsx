"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { euros, nombre } from "@/lib/format";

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
 * Réservé aux tuiles de la console. La valeur finale est donnée au lecteur
 * d'écran dès le départ : il lit le montant, pas le défilé. Le format est un
 * nom et non une fonction, parce que les tuiles sont rendues côté serveur et
 * qu'une fonction ne traverse pas la frontière vers le client.
 */
export function Compteur({
  valeur,
  format,
}: {
  valeur: number;
  format: "euros" | "nombre";
}) {
  const sobre = useReducedMotion();
  const rendu = format === "euros" ? euros : nombre;
  const [affiche, setAffiche] = useState(0);
  const immobile = sobre || valeur === 0;

  useEffect(() => {
    if (immobile) return;
    // 0,6 s : un peu plus que le reste du fichier, le temps que le chiffre
    // soit perçu comme une montée et non comme un saut.
    const duree = 600;
    const debut = performance.now();
    let image = 0;
    const pas = (t: number) => {
      const p = Math.min(1, (t - debut) / duree);
      setAffiche(Math.round(valeur * (1 - (1 - p) ** 3)));
      if (p < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [valeur, immobile]);

  return (
    <span aria-label={rendu(valeur)} style={{ fontVariantNumeric: "tabular-nums" }}>
      <span aria-hidden>{rendu(immobile ? valeur : affiche)}</span>
    </span>
  );
}
