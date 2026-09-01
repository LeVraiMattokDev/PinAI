import { CSSProperties } from "react";
import { c, f, hatch } from "@/lib/theme";

/**
 * Aplat rayé qui tient lieu de capture d'écran dans les maquettes, avec son
 * étiquette monospace en bas à gauche. À remplacer par de vraies images
 * lorsqu'elles seront disponibles.
 */
export function Hatch({
  label,
  height,
  step = 10,
  border = 2,
  radius = 16,
  shadow,
  style,
}: {
  label?: string;
  height?: number | string;
  step?: number;
  border?: number;
  radius?: number;
  shadow?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        height,
        border: `${border}px solid ${c.ink}`,
        borderRadius: radius,
        boxShadow: shadow,
        background: hatch(step),
        display: "flex",
        alignItems: "flex-end",
        padding: 14,
        ...style,
      }}
    >
      {label ? (
        <span
          style={{
            fontFamily: f.mono,
            fontSize: 11.5,
            padding: "5px 10px",
            background: c.card,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 6,
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}
