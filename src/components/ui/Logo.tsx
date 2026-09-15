import Image from "next/image";

/**
 * La marque de PinAI : la bulle à oreilles, et ses trois points.
 *
 * Le dessin vient de `layers/logo.png` du projet Claude Design « Animating the
 * logo », réduit de 1254 à 512 px et converti en WebP (735 Ko → 23 Ko : c'est
 * une image présente dans l'en-tête et le pied de page de chaque écran).
 *
 * Les trois points ne sont **pas** dans l'image — vérifié pixel par pixel :
 * aux coordonnées des points, le fichier est orange. C'est voulu, et c'est ce
 * qui permet de les faire sauter par-dessus un logo qui, lui, reste intact.
 *
 * Toute la géométrie est en pourcentage de la boîte, reprise de la composition
 * et divisée par ses 1254 unités. Le logo est donc net à n'importe quelle
 * taille, et les points restent alignés sans qu'on ait à y revenir.
 *
 * Le mouvement est décrit dans `globals.css`.
 */

/** Centres des trois points, en pourcentage de la largeur (455, 611, 768 / 1254). */
const POINTS = [36.28, 48.72, 61.24];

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
   * page et non depuis une mise en page partagée, donc l'en-tête est remonté à
   * chaque navigation. Allumé partout, l'atterrissage se rejouerait à chaque
   * clic de menu — une entrée en scène ne vaut que si elle n'arrive qu'une
   * fois. À réserver à un écran où le logo est le sujet.
   */
  arrivee?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label="PinAI"
      style={{
        position: "relative",
        display: "inline-block",
        width: size,
        height: size,
        flex: "none",
        // Sert à l'épaisseur des ondes, seule mesure qui ne peut pas s'écrire
        // en pourcentage.
        ["--pinai-taille" as string]: `${size}px`,
      }}
    >
      <span
        className={arrivee ? "pinai-arrivee" : undefined}
        style={{ position: "absolute", inset: 0 }}
      >
        {/* Les ondes restent hors du balancement : elles partent de la bulle,
            elles ne la suivent pas dans son mouvement. */}
        {rings ? (
          <>
            <span className="pinai-onde" />
            <span className="pinai-onde" />
          </>
        ) : null}

        <span className="pinai-balance" style={{ position: "absolute", inset: 0 }}>
          <Image
            src="/logo-pinai.webp"
            alt=""
            width={512}
            height={512}
            // Une marque d'en-tête n'a pas à attendre le défilement : le
            // chargement différé la ferait apparaître après le reste. Pas
            // `priority` pour autant, qui poserait une balise de préchargement
            // par instance — et il y en a jusqu'à quatre sur l'écran de chat.
            loading="eager"
            style={{ width: "100%", height: "100%", display: "block" }}
          />
          {POINTS.map((gauche) => (
            <span
              key={gauche}
              className={bouncing ? "pinai-dot" : undefined}
              style={{
                position: "absolute",
                // 52/1254 de rayon, donc 8,294 % de diamètre, centré sur son point.
                left: `${gauche - 4.147}%`,
                top: `${57.58 - 4.147}%`,
                width: "8.294%",
                height: "8.294%",
                borderRadius: "50%",
                // `DARK` de la composition, plus sombre que l'encre du site.
                background: "#3A2015",
              }}
            />
          ))}
        </span>
      </span>
    </span>
  );
}
