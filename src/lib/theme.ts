/**
 * Jetons de design PinAI, repris tels quels des maquettes Claude Design
 * (projet 72b6c003-c337-4139-8cf3-4ae68a2ba5a0).
 *
 * Les maquettes utilisent des styles en ligne avec des valeurs hexadécimales
 * littérales. On les centralise ici pour que le portage reste fidèle tout en
 * restant modifiable en un seul endroit.
 */

export const c = {
  /** Fond principal du site et de l'app */
  paper: "#F5F4ED",
  /** Fond des zones secondaires : sidebar, sections alternées, pied de page */
  sand: "#F0EEE2",
  /** Fond des cartes et des champs */
  card: "#FDFBF4",
  /** Rose pâle : états actifs, bulles utilisateur, badges */
  blush: "#F1DDD2",
  /** Beige des avatars et des pistes d'interrupteur */
  clay: "#E9E3D2",

  /** Texte principal, également couleur des bordures pleines */
  ink: "#3A281E",
  /** Texte secondaire */
  muted: "#6B5749",
  /** Texte tertiaire, légendes */
  faint: "#8A7A6D",

  /** Accent principal */
  accent: "#D96845",
  /** Accent survolé */
  accentHover: "#C75C3B",
  /** Accent lien survolé (écran de chat) */
  accentDeep: "#B44F31",

  /** Vert des états opérationnels */
  green: "#7E9A5E",
  greenText: "#6B7F4E",
  greenBg: "#EDF0E4",
  /** Ambre des états dégradés */
  amber: "#D9A445",
  amberBg: "#F6E4C4",
  /** Rouge des pannes et des actions destructrices */
  red: "#C0553F",
  redBg: "#F0CFC5",
} as const;

/** Bordure de teinte encre à opacité variable (utilisée partout dans les maquettes) */
export const line = (alpha: number) => `rgba(58,40,30,${alpha})`;

/** Familles de polices, câblées sur les variables posées par next/font */
export const f = {
  sans: "var(--font-sans), system-ui, sans-serif",
  serif: "var(--font-serif), Newsreader, serif",
  mono: "var(--font-mono), 'JetBrains Mono', monospace",
} as const;

/** Aplat rayé qui tient lieu de capture d'écran dans les maquettes */
export const hatch = (step = 10) =>
  `repeating-linear-gradient(135deg,#EFE7DA 0 ${step}px,#E4D8C6 ${step}px ${step * 2}px)`;
