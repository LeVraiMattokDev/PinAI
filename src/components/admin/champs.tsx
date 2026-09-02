"use client";

import { useState } from "react";

/**
 * Champs de saisie de la console qui ne se battent pas contre celui qui tape.
 *
 * Le piège est toujours le même : un champ contrôlé dont la valeur affichée
 * est recalculée depuis la donnée enregistrée. À chaque touche le texte est
 * reconstruit, et tout ce qui n'a pas encore de sens disparaît aussitôt. Une
 * ligne vide qu'on vient d'ouvrir est filtrée avant qu'on ait pu la remplir ;
 * une virgule fraîchement tapée s'évapore parce que « 12, » vaut 12.
 *
 * La règle appliquée ici : le champ affiche le texte tapé, tel quel, et n'émet
 * que la valeur nettoyée. Le parent n'enregistre donc jamais de ligne vide,
 * sans que la saisie en pâtisse.
 */

/** Une ligne par élément. Les lignes vides servent à taper, elles ne sortent pas. */
export function ChampLignes({
  value,
  onChange,
  rows = 4,
  placeholder,
  style,
}: {
  value: string[];
  onChange: (lignes: string[]) => void;
  rows?: number;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const nettoyer = (texte: string) =>
    texte
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim() !== "");

  const [texte, setTexte] = useState(() => value.join("\n"));

  // Quand la valeur change ailleurs — une remise aux textes livrés, un autre
  // document ouvert — le champ doit suivre. La dernière valeur vue est gardée
  // en état pour la comparer, sans écraser une saisie en cours.
  const [vue, setVue] = useState(() => value.join("|"));
  const recu = value.join("|");
  if (recu !== vue) {
    setVue(recu);
    setTexte(value.join("\n"));
  }

  return (
    <textarea
      value={texte}
      placeholder={placeholder}
      rows={rows}
      onChange={(e) => {
        setTexte(e.target.value);
        const lignes = nettoyer(e.target.value);
        setVue(lignes.join("|"));
        onChange(lignes);
      }}
      style={style}
    />
  );
}

/** Nombre entier. Le champ peut rester vide le temps qu'on retape. */
export function ChampNombre({
  value,
  onChange,
  placeholder,
  style,
}: {
  value: number;
  onChange: (n: number) => void;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const [texte, setTexte] = useState(() => String(value));
  const [vue, setVue] = useState(value);

  if (value !== vue) {
    setVue(value);
    setTexte(String(value));
  }

  return (
    <input
      value={texte}
      placeholder={placeholder}
      inputMode="numeric"
      onChange={(e) => {
        // Vidé pour être retapé, le champ vaut zéro à l'enregistrement mais
        // reste vide à l'écran : afficher « 0 » obligerait à l'effacer d'abord.
        const brut = e.target.value.replace(/[^0-9-]/g, "");
        setTexte(brut);
        const n = brut === "" || brut === "-" ? 0 : Number(brut);
        setVue(n);
        onChange(n);
      }}
      style={style}
    />
  );
}

/**
 * Nombre à virgule. Même règle que `ChampNombre`, mais il faut en plus laisser
 * vivre les états intermédiaires : « 3, » et « 3. » ne sont pas encore des
 * nombres, et les reconstruire depuis la valeur enregistrée effacerait la
 * virgule à l'instant où on la tape.
 *
 * La virgule est acceptée à l'écran et convertie en point pour le calcul :
 * personne ne tape « 3.5 » sur un clavier suisse.
 *
 * `vide` dit ce que vaut un champ effacé. Un poids de quota repart à 1, une
 * température à `null` pour retomber sur le réglage global.
 */
export function ChampDecimal({
  value,
  onChange,
  vide,
  min = 0,
  max = 1000,
  placeholder,
  style,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  vide: number | null;
  min?: number;
  max?: number;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const afficher = (v: number | null) => (v === null ? "" : String(v));
  const [texte, setTexte] = useState(() => afficher(value));
  const [vue, setVue] = useState(value);

  if (value !== vue) {
    setVue(value);
    setTexte(afficher(value));
  }

  return (
    <input
      value={texte}
      placeholder={placeholder}
      inputMode="decimal"
      onChange={(e) => {
        // On garde chiffres, virgule et point, et on laisse le texte tel quel :
        // c'est ce qui permet de taper « 3, » puis « 3,5 ».
        const brut = e.target.value.replace(/[^0-9.,]/g, "");
        setTexte(brut);

        const n = Number(brut.replace(",", "."));
        const valeur =
          brut === "" || !Number.isFinite(n)
            ? vide
            : Math.min(max, Math.max(min, n));
        setVue(valeur);
        onChange(valeur);
      }}
      style={style}
    />
  );
}
