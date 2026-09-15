import { c } from "@/lib/theme";

/**
 * Bulle de dialogue orange à trois points, marque de PinAI.
 *
 * Le mouvement reprend la composition « Logo Animation » de Claude Design, en
 * gardant son principe : **le logo reste intact**. Rien n'est découpé en
 * calques — le balancement vient d'un skew amorti appliqué au dessin entier,
 * et seuls les trois points sont animés par-dessus. Les proportions viennent
 * de la composition d'origine, ramenées de sa boîte de 1254 unités au
 * `viewBox` de 512 (facteur 0,408) : un saut de 34 y devient 14 ici.
 *
 * Les valeurs numériques sont dans `globals.css`, avec les images-clés.
 *
 * `bouncing` anime les points. `rings` ajoute les ondes au survol. `arrivee`
 * rejoue l'atterrissage — voir plus bas pourquoi il est éteint par défaut.
 */
export function LogoMark({
  size = 36,
  bouncing = true,
  rings = true,
  arrivee = false,
}: {
  size?: number;
  bouncing?: boolean;
  rings?: boolean;
  /**
   * L'entrée en scène : le logo tombe, atterrit, s'écrase, se rétablit.
   *
   * Éteint par défaut, et ce n'est pas un oubli : `SiteShell` est rendu par
   * page et non depuis une mise en page partagée, donc l'en-tête est remonté
   * à chaque navigation. Allumé partout, l'atterrissage se rejouerait à
   * chaque clic de menu — une entrée en scène ne vaut que si elle n'arrive
   * qu'une fois. À réserver à un écran où le logo est le sujet.
   */
  arrivee?: boolean;
}) {
  const dot = bouncing ? "pinai-dot" : undefined;
  return (
    <svg
      viewBox="0 0 512 512"
      style={{ width: size, height: size, flex: "none", overflow: "visible" }}
      aria-label="PinAI"
      role="img"
    >
      <g className={arrivee ? "pinai-arrivee" : undefined}>
        {/* Les ondes restent hors du balancement : elles partent de la bulle,
            elles ne la suivent pas dans son mouvement. */}
        {rings ? (
          <>
            <circle className="pinai-onde" cx="249" cy="304" r="131" />
            <circle className="pinai-onde" cx="249" cy="304" r="131" />
          </>
        ) : null}

        <g className="pinai-balance">
          <path
            d="M256 54C149 54 66 125 66 215c0 54 29 102 76 132l-30 89c-4 13 10 23 22 16l87-50c11 2 23 4 35 4 107 0 190-71 190-161S363 54 256 54Z"
            fill={c.accent}
            stroke={c.ink}
            strokeWidth={20}
            strokeLinejoin="round"
          />
          <circle className={dot} cx="176" cy="220" r="34" fill={c.ink} />
          <circle className={dot} cx="256" cy="220" r="34" fill={c.ink} />
          <circle className={dot} cx="336" cy="220" r="34" fill={c.ink} />
        </g>
      </g>
    </svg>
  );
}
