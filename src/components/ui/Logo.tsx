import { c } from "@/lib/theme";

/**
 * Bulle de dialogue orange à trois points, marque de PinAI.
 * `bouncing` active l'animation des points (classe définie dans globals.css).
 */
export function LogoMark({
  size = 36,
  bouncing = true,
}: {
  size?: number;
  bouncing?: boolean;
}) {
  const dot = bouncing ? "pinai-dot" : undefined;
  return (
    <svg
      viewBox="0 0 512 512"
      style={{ width: size, height: size, flex: "none", overflow: "visible" }}
      aria-label="PinAI"
      role="img"
    >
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
    </svg>
  );
}
