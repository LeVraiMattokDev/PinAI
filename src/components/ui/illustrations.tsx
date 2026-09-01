import { c } from "@/lib/theme";

/**
 * Illustrations dessinées en SVG, dans le langage visuel des maquettes :
 * traits épais couleur encre, aplats papier et rose pâle, accent orange,
 * ombre portée dure. Elles remplacent les aplats rayés qui tenaient lieu de
 * captures d'écran, et n'ajoutent aucun fichier à charger.
 */

const INK = c.ink;
const ACCENT = c.accent;
const CARD = c.card;
const SAND = c.sand;
const BLUSH = c.blush;
const CLAY = c.clay;

type Props = { className?: string; ariaLabel?: string };

/** Ombre portée dure, à la manière des cartes du site. */
function Shadow({
  x,
  y,
  width,
  height,
  radius = 14,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
}) {
  return (
    <rect
      x={x + 6}
      y={y + 6}
      width={width}
      height={height}
      rx={radius}
      fill={INK}
    />
  );
}

/** Les trois points de la marque, en petit. */
function Mark({ x, y, size = 26 }: { x: number; y: number; size?: number }) {
  const r = size / 7.5;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M ${size / 2} 2 C ${size * 0.18} 2 2 ${size * 0.27} 2 ${size * 0.45} c 0 ${size * 0.2} ${size * 0.12} ${size * 0.32} ${size * 0.24} ${size * 0.4} l -${size * 0.06} ${size * 0.18} c -0.01 0.05 0.04 0.09 0.09 0.06 l ${size * 0.18} -${size * 0.1} c ${size * 0.05} 0.01 ${size * 0.1} 0.02 ${size * 0.15} 0.02 ${size * 0.21} 0 ${size * 0.38} -${size * 0.14} ${size * 0.38} -${size * 0.32} S ${size * 0.71} 2 ${size / 2} 2 Z`}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <circle cx={size * 0.34} cy={size * 0.43} r={r} fill={INK} />
      <circle cx={size * 0.5} cy={size * 0.43} r={r} fill={INK} />
      <circle cx={size * 0.66} cy={size * 0.43} r={r} fill={INK} />
    </g>
  );
}

/** Ligne de texte simulée. */
function Line({
  x,
  y,
  width,
  color = CLAY,
  height = 8,
}: {
  x: number;
  y: number;
  width: number;
  color?: string;
  height?: number;
}) {
  return (
    <rect x={x} y={y} width={width} height={height} rx={height / 2} fill={color} />
  );
}

/** Fenêtre de conversation : le visuel principal du site. */
export function ChatIllustration({ className, ariaLabel }: Props) {
  return (
    <svg
      viewBox="0 0 640 404"
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "Une conversation avec PinAI"}
    >
      <Shadow x={4} y={4} width={628} height={388} radius={18} />
      <rect
        x={4}
        y={4}
        width={628}
        height={388}
        rx={18}
        fill={CARD}
        stroke={INK}
        strokeWidth={3}
      />

      {/* Barre latérale */}
      <path
        d="M4 22 A18 18 0 0 1 22 4 H188 V392 H22 A18 18 0 0 1 4 374 Z"
        fill={SAND}
        stroke={INK}
        strokeWidth={3}
      />
      <Mark x={24} y={26} size={28} />
      <Line x={60} y={34} width={54} color={INK} height={9} />
      <rect
        x={24}
        y={72}
        width={140}
        height={30}
        rx={9}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2.5}
      />
      <Line x={44} y={83} width={100} color={CARD} height={7} />
      {[124, 164, 204, 244].map((y, i) => (
        <g key={y}>
          {i === 0 ? (
            <rect
              x={24}
              y={y - 8}
              width={140}
              height={32}
              rx={9}
              fill={BLUSH}
              stroke={INK}
              strokeWidth={2}
            />
          ) : null}
          <Line x={36} y={y} width={i === 0 ? 108 : 96 - i * 8} color={INK} />
          <Line x={36} y={y + 13} width={52} color={CLAY} height={6} />
        </g>
      ))}

      {/* Fil de discussion */}
      <g>
        {/* Message de l'utilisateur */}
        <rect
          x={352}
          y={34}
          width={252}
          height={62}
          rx={14}
          fill={BLUSH}
          stroke={INK}
          strokeWidth={2.5}
        />
        <Line x={372} y={54} width={212} color={INK} />
        <Line x={372} y={72} width={150} color={INK} />

        {/* Réponse de l'assistant */}
        <Mark x={214} y={122} size={26} />
        <Line x={252} y={128} width={320} color={INK} />
        <Line x={252} y={146} width={286} color={INK} />
        <Line x={252} y={164} width={214} color={INK} />

        {/* Bloc de code */}
        <rect
          x={252}
          y={190}
          width={330}
          height={92}
          rx={11}
          fill="#FBF8EE"
          stroke={INK}
          strokeWidth={2.5}
        />
        <path
          d="M252 214 h330"
          stroke={INK}
          strokeWidth={2}
        />
        <Line x={266} y={198} width={44} color={CLAY} height={7} />
        <rect
          x={528}
          y={195}
          width={42}
          height={14}
          rx={5}
          fill={CARD}
          stroke={INK}
          strokeWidth={1.5}
        />
        <Line x={266} y={228} width={62} color="#A8452B" height={7} />
        <Line x={334} y={228} width={104} color={CLAY} height={7} />
        <Line x={280} y={246} width={150} color="#5F7A47" height={7} />
        <Line x={280} y={264} width={92} color={CLAY} height={7} />
      </g>

      {/* Zone de saisie */}
      <rect
        x={214}
        y={306}
        width={392}
        height={66}
        rx={16}
        fill={CARD}
        stroke={INK}
        strokeWidth={3}
      />
      <Line x={234} y={324} width={210} color={CLAY} />
      <rect
        x={234}
        y={344}
        width={92}
        height={16}
        rx={8}
        fill={BLUSH}
        stroke={INK}
        strokeWidth={1.5}
      />
      <rect
        x={562}
        y={332}
        width={30}
        height={30}
        rx={9}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2.5}
      />
      <path
        d="M577 355 v-15 m0 0 l-5 5 m5 -5 l5 5"
        stroke={CARD}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/** Le panneau Mémoire, avec ses notes éditables. */
export function MemoryIllustration({ className, ariaLabel }: Props) {
  return (
    <svg
      viewBox="0 0 480 320"
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "Le panneau Mémoire"}
    >
      <Shadow x={4} y={4} width={468} height={308} />
      <rect
        x={4}
        y={4}
        width={468}
        height={308}
        rx={14}
        fill={SAND}
        stroke={INK}
        strokeWidth={3}
      />
      <path d="M4 62 h468" stroke={INK} strokeWidth={3} />
      <Line x={28} y={28} width={92} color={INK} height={11} />
      <rect
        x={396}
        y={24}
        width={52}
        height={22}
        rx={11}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2.5}
      />
      <circle cx={438} cy={35} r={7} fill={INK} />

      {[86, 152, 218].map((y, i) => (
        <g key={y}>
          <rect
            x={28}
            y={y}
            width={424}
            height={52}
            rx={11}
            fill={CARD}
            stroke={INK}
            strokeWidth={2}
            strokeDasharray={i === 2 ? "7 5" : undefined}
          />
          <Line x={46} y={y + 14} width={330 - i * 46} color={INK} />
          <Line x={46} y={y + 32} width={120} color={CLAY} height={6} />
          <rect
            x={382}
            y={y + 28}
            width={52}
            height={14}
            rx={6}
            fill={SAND}
            stroke={INK}
            strokeWidth={1.5}
          />
        </g>
      ))}

      <rect
        x={28}
        y={280}
        width={330}
        height={22}
        rx={9}
        fill={CARD}
        stroke={INK}
        strokeWidth={2}
      />
      <rect
        x={368}
        y={280}
        width={84}
        height={22}
        rx={9}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2}
      />
    </svg>
  );
}

/** Le bloc de réflexion approfondie au-dessus d'une réponse. */
export function ReasoningIllustration({ className, ariaLabel }: Props) {
  return (
    <svg
      viewBox="0 0 480 320"
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "La réflexion approfondie"}
    >
      <Shadow x={4} y={4} width={468} height={308} />
      <rect
        x={4}
        y={4}
        width={468}
        height={308}
        rx={14}
        fill={CARD}
        stroke={INK}
        strokeWidth={3}
      />

      <Mark x={28} y={30} size={26} />

      <rect
        x={70}
        y={28}
        width={378}
        height={86}
        rx={12}
        fill={SAND}
        stroke={INK}
        strokeWidth={2}
        strokeDasharray="7 5"
      />
      <Line x={88} y={44} width={128} color={ACCENT} height={7} />
      <Line x={88} y={64} width={330} color={CLAY} />
      <Line x={88} y={82} width={276} color={CLAY} />

      <Line x={70} y={136} width={368} color={INK} />
      <Line x={70} y={158} width={330} color={INK} />
      <Line x={70} y={180} width={382} color={INK} />
      <Line x={70} y={202} width={244} color={INK} />

      {/* Bascule « réflexion approfondie » */}
      <rect
        x={70}
        y={244}
        width={222}
        height={38}
        rx={19}
        fill={BLUSH}
        stroke={INK}
        strokeWidth={2.5}
      />
      <rect
        x={86}
        y={256}
        width={38}
        height={20}
        rx={10}
        fill={ACCENT}
        stroke={INK}
        strokeWidth={2}
      />
      <circle cx={114} cy={266} r={6} fill={INK} />
      <Line x={136} y={261} width={132} color={INK} />
    </svg>
  );
}

/** Une image commentée dans le fil. */
export function VisionIllustration({ className, ariaLabel }: Props) {
  return (
    <svg
      viewBox="0 0 480 320"
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "Une image lue par PinAI"}
    >
      <Shadow x={4} y={4} width={468} height={308} />
      <rect
        x={4}
        y={4}
        width={468}
        height={308}
        rx={14}
        fill={CARD}
        stroke={INK}
        strokeWidth={3}
      />

      {/* Message de l'utilisateur, avec image */}
      <rect
        x={168}
        y={26}
        width={284}
        height={158}
        rx={13}
        fill={BLUSH}
        stroke={INK}
        strokeWidth={2.5}
      />
      <rect
        x={186}
        y={42}
        width={248}
        height={98}
        rx={9}
        fill={CLAY}
        stroke={INK}
        strokeWidth={2}
      />
      {/* Paysage stylisé */}
      <circle cx={396} cy={68} r={13} fill={ACCENT} stroke={INK} strokeWidth={2} />
      <path
        d="M186 122 L232 82 L268 116 L306 76 L362 122 Z"
        fill={SAND}
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path d="M186 140 h248" stroke={INK} strokeWidth={2} />
      <Line x={186} y={152} width={196} color={INK} />

      {/* Réponse */}
      <Mark x={28} y={210} size={26} />
      <Line x={70} y={214} width={352} color={INK} />
      <Line x={70} y={236} width={310} color={INK} />
      <Line x={70} y={258} width={248} color={INK} />
      <rect
        x={70}
        y={282}
        width={68}
        height={18}
        rx={7}
        fill={SAND}
        stroke={INK}
        strokeWidth={1.5}
      />
      <rect
        x={148}
        y={282}
        width={82}
        height={18}
        rx={7}
        fill={SAND}
        stroke={INK}
        strokeWidth={1.5}
      />
    </svg>
  );
}

/**
 * Couverture d'article. Le motif dérive du texte fourni, si bien que deux
 * articles n'ont pas la même sans qu'on ait à choisir quoi que ce soit.
 */
export function ArticleCover({
  seed,
  className,
  ariaLabel,
}: Props & { seed: string }) {
  // Somme de contrôle simple : suffisante pour varier, et stable d'un rendu à
  // l'autre, ce qui évite tout écart entre serveur et navigateur.
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }

  const palette = [ACCENT, "#B9772F", "#7E9A5E", "#A8452B", "#7B6A4E"];
  const tone = palette[hash % palette.length];
  const variant = Math.floor(hash / 7) % 3;
  const cols = 4 + (hash % 3);

  return (
    <svg
      viewBox="0 0 400 220"
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "Illustration de l'article"}
    >
      <rect width={400} height={220} fill={SAND} />

      {variant === 0 ? (
        <g>
          {Array.from({ length: cols }, (_, i) => {
            const h = 40 + ((hash >> i) % 5) * 26;
            return (
              <rect
                key={i}
                x={40 + i * (320 / cols)}
                y={180 - h}
                width={320 / cols - 18}
                height={h}
                rx={8}
                fill={i % 2 === 0 ? tone : CARD}
                stroke={INK}
                strokeWidth={2.5}
              />
            );
          })}
        </g>
      ) : null}

      {variant === 1 ? (
        <g>
          <circle
            cx={150}
            cy={110}
            r={68}
            fill={tone}
            stroke={INK}
            strokeWidth={3}
          />
          <circle
            cx={248}
            cy={110}
            r={68}
            fill={CARD}
            fillOpacity={0.9}
            stroke={INK}
            strokeWidth={3}
          />
          <circle cx={199} cy={110} r={16} fill={BLUSH} stroke={INK} strokeWidth={2.5} />
        </g>
      ) : null}

      {variant === 2 ? (
        <g>
          {Array.from({ length: 5 }, (_, i) => (
            <rect
              key={i}
              x={48}
              y={38 + i * 30}
              width={304 - ((hash >> (i + 2)) % 5) * 44}
              height={16}
              rx={8}
              fill={i === 1 ? tone : CARD}
              stroke={INK}
              strokeWidth={2.5}
            />
          ))}
        </g>
      ) : null}
    </svg>
  );
}
