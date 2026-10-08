"use client";

import { useChangerLangue, useLangue, useTextes } from "@/components/ui/Langue";
import { T_SITE } from "@/lib/textes/site";
import { c } from "@/lib/theme";

/**
 * FR / EN, dans le pied de page : la langue suit le navigateur, ce sélecteur
 * sert à qui veut l'autre. Chaque langue s'écrit dans sa propre langue, pour
 * qu'on la reconnaisse même sans lire la page.
 */
export function ChoixLangue() {
  const langue = useLangue();
  const changer = useChangerLangue();
  const t = useTextes(T_SITE).pied;
  return (
    <div role="group" aria-label={t.langue} style={{ display: "inline-flex", gap: 2, padding: 2, border: `1px solid ${c.edge}`, borderRadius: 99 }}>
      {(["fr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={langue === l}
          onClick={() => langue !== l && changer(l)}
          style={{
            font: "inherit",
            fontSize: 13,
            padding: "3px 10px",
            border: "none",
            borderRadius: 99,
            cursor: langue === l ? "default" : "pointer",
            background: langue === l ? c.blush : "transparent",
            color: langue === l ? c.ink : c.faint,
          }}
        >
          {l === "fr" ? "Français" : "English"}
        </button>
      ))}
    </div>
  );
}
