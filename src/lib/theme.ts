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
  /**
   * Texte tertiaire, légendes. Assombri depuis `#8A7A6D`, qui plafonnait à
   * 3,75:1 sur `paper` alors que ce jeton habille surtout de la petite
   * typographie (horodatages, mentions, aides de champ).
   * 5,06:1 sur `paper`, 5,39:1 sur `card`, 4,79:1 sur `sand`.
   * Sur `blush`, `clay` et `redBg` — plus sombres — préférer `muted`.
   */
  faint: "#75655A",

  /** Accent principal : bordures, icônes, aplats décoratifs (seuil 3:1) */
  accent: "#D96845",
  /**
   * Accent survolé, fond des boutons au survol. Assombri depuis `#C75C3B` :
   * celui-ci ne tenait que 4,04:1 avec `card`, donc survoler un bouton faisait
   * *baisser* son contraste sous les 4,94:1 du repos. 5,96:1 désormais.
   */
  accentHover: "#A04629",
  /**
   * Accent lisible : fond des boutons d'action et liens du chat.
   * `accent` ne tient que 3,37:1 avec `card` en texte dessus, sous les 4,5:1
   * exigés ; celui-ci donne 4,94:1. À utiliser dès qu'un texte se pose sur
   * l'accent ou que l'accent est lui-même du texte.
   */
  accentDeep: "#B44F31",

  /**
   * Vert des états opérationnels. `green` ne sert que de pastille, de bordure
   * et de remplissage de jauge — seuil non-texte de 3:1, que `#7E9A5E`
   * n'atteignait pas (2,70:1 sur `sand`). 3,92:1 sur `sand`, 4,14:1 sur
   * `paper`. `greenText` est du texte : 5,03:1 sur `sand`, 5,32:1 sur `paper`.
   */
  green: "#647E42",
  greenText: "#586B3C",
  greenBg: "#EDF0E4",
  /**
   * Ambre des états dégradés. Même rôle non-texte que `green`, mais `#D9A445`
   * tombait à 1,80:1 sur `amberBg` — une pastille « dégradé » indiscernable de
   * son propre bandeau. 3,19:1 sur `amberBg`, 3,42:1 sur `sand`.
   */
  amber: "#A87619",
  amberBg: "#F6E4C4",
  /**
   * Rouge des pannes et des actions destructrices. `#C0553F` ne tenait que
   * 3,13:1 sur `redBg` : le message d'erreur était le moins lisible de
   * l'écran. 4,64:1 sur `redBg`, 6,12:1 sur `paper`, 6,52:1 sur `card` — et
   * 6,52:1 en fond de bouton avec `card` en texte.
   */
  red: "#9E3B28",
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

