"use client";

import { useState } from "react";
import { useTextes } from "@/components/ui/Langue";
import { T_FIL } from "@/lib/textes/fil";
import { c, line } from "@/lib/theme";

/**
 * Le cadre d'une image générée, de l'attente à l'image nette.
 *
 * Adapté de RefineFrame (React Bits), réduit à deux temps. Sans image, le
 * cadre a déjà sa forme, balayé d'une bande de lumière : la conversation ne
 * saute pas quand l'image arrive. Avec l'image, elle sort du flou au lieu
 * d'apparaître d'un coup. Mouvement réduit : ni balayage ni transition
 * (voir `.cadre-image` dans globals.css).
 */
export function CadreImage({ src, alt }: { src?: string; alt?: string }) {
  const [nette, setNette] = useState(false);
  const t = useTextes(T_FIL);

  return (
    <div
      className="cadre-image"
      data-attente={src ? undefined : ""}
      style={{
        position: "relative",
        width: "100%",
        // Carré pendant l'attente : borné par la hauteur, sinon il pousse le
        // compositeur hors de l'écran sur un portable.
        maxWidth: src ? 620 : "min(620px, 52vh)",
        aspectRatio: src ? undefined : "1 / 1",
        overflow: "hidden",
        background: c.sand,
        border: `1px solid ${c.edge}`,
        borderRadius: 12,
      }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt ?? t.imageGeneree}
          onLoad={() => setNette(true)}
          // Une image déjà chargée avant l'hydratation (historique, cache)
          // ne déclenche plus `load` : sans ceci, elle resterait floue.
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0) setNette(true);
          }}
          className="cadre-image__media"
          data-nette={nette ? "" : undefined}
          style={{ display: "block", width: "100%", maxHeight: 620, objectFit: "contain" }}
        />
      ) : (
        <>
          <span aria-hidden className="cadre-image__balayage" />
          <span
            role="status"
            style={{
              position: "absolute",
              left: 12,
              bottom: 12,
              padding: "5px 11px",
              borderRadius: 99,
              background: "rgba(19,19,18,0.7)",
              border: `1px solid ${line(0.12)}`,
              fontSize: 12.5,
              color: c.muted,
            }}
          >
            {t.generationImage}
          </span>
        </>
      )}
    </div>
  );
}
