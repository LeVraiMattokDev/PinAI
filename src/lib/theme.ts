/**
 * Jetons de design PinAI, direction « Graphite » (maquette Claude Design
 * « PinAI Graphite », octobre 2026) : neutre chaud, sombre, sans accent coloré.
 *
 * Les noms de jetons sont ceux de la palette précédente, claire. On les a
 * gardés parce qu'ils décrivent un rôle et non une teinte, et que soixante-dix
 * fichiers s'y appuient. La correspondance qui fait tenir la bascule : le fond
 * devient sombre, l'encre devient claire, et l'accent — qui portait les boutons
 * d'action — devient l'aplat clair de la maquette. Les 67 endroits qui posent
 * `color: c.card` sur un aplat `ink` ou `accentDeep` donnent donc du foncé sur
 * clair : exactement les boutons de Graphite.
 */

export const c = {
  /** Fond principal du site et de l'app */
  paper: "#131312",
  /** Fond des zones secondaires : sidebar, sections alternées, pied de page */
  sand: "#171716",
  /** Fond des cartes et des champs ; aussi le texte posé sur un aplat clair */
  card: "#1C1C1B",
  /** États actifs, bulles utilisateur, badges */
  blush: "#232321",
  /** Avatars et pistes d'interrupteur */
  clay: "#2A2A28",

  /** Texte principal, également aplat des boutons inversés */
  ink: "#ECEBE8",
  /** Texte secondaire. 7,3:1 sur `paper`. */
  muted: "#A3A19C",
  /**
   * Texte tertiaire, légendes. 5,6:1 sur `paper`, 4,75:1 sur `blush`. Sur
   * `clay`, il tombe à 4,3:1 : y préférer `muted`.
   */
  faint: "#8F8D88",

  /**
   * Filet des cartes, champs et séparateurs. La maquette ne trace jamais une
   * bordure dans la couleur du texte : c'est ce qui la rend calme.
   */
  edge: "#2E2E2C",
  /** Ombre portée des surfaces qui flottent : composeur, cartes mises en avant. */
  ombre: "0 20px 60px rgba(0,0,0,0.35)",

  /** Accent décoratif : icônes, jauges, interrupteurs allumés (seuil 3:1). */
  accent: "#BDBBB6",
  /** Aplat des boutons d'action au survol. */
  accentHover: "#FFFFFF",
  /**
   * Aplat des boutons d'action, et couleur d'un lien posé dans un texte.
   * Graphite n'a pas d'accent coloré : l'action est le seul aplat clair de
   * l'écran, et c'est ce contraste qui la désigne.
   */
  accentDeep: "#ECEBE8",

  /**
   * L'orange du logo, éclairci juste assez pour tenir 6:1 sur le fond et
   * 5,5:1 sous un texte `card`. La seule couleur chaude du site : elle
   * signe les moments qui comptent (l'action principale, le champ qu'on
   * remplit, PinBot au travail, le forfait conseillé) et rien d'autre.
   * Au-delà de quelques touches par écran, on retombe dans l'ancien beige.
   */
  signature: "#E2734F",
  /** Lueur de la signature, pour les halos et les ombres colorées. */
  signatureHalo: "rgba(226,115,79,0.32)",

  /**
   * Vert des états opérationnels. `green` ne sert que de pastille, de bordure
   * et de remplissage de jauge (seuil 3:1) ; `greenText` est du texte.
   */
  green: "#7FA35A",
  greenText: "#A3C485",
  greenBg: "#1C2418",
  /** Ambre des états dégradés, même partage des rôles que le vert. */
  amber: "#D4A03F",
  amberBg: "#2B2416",
  /**
   * Rouge des pannes et des actions destructrices. Texte lisible sur `redBg`
   * comme sur `paper`, et aplat de bouton sous un texte `card`.
   */
  red: "#EF8A76",
  redBg: "#361C17",
} as const;

/** Filet de teinte encre à opacité variable. */
export const line = (alpha: number) => `rgba(236,235,232,${alpha})`;

/** Familles de polices, câblées sur les variables posées par next/font */
export const f = {
  sans: "var(--font-sans), system-ui, sans-serif",
  /** Titres. Graphite n'a qu'une famille : SN Pro, plus grasse et plus serrée. */
  titre: "var(--font-sans), system-ui, sans-serif",
  /**
   * Les grands titres de la vitrine seulement. SN Pro partout uniformisait
   * tout ; une police à empattements sur les titres d'appel donne le ton
   * éditorial, et l'application, elle, reste en SN Pro.
   */
  affiche: "var(--font-affiche), Georgia, serif",
  mono: "var(--font-mono), 'JetBrains Mono', monospace",
} as const;
