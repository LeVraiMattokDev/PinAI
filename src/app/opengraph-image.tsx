import { ImageResponse } from "next/og";
import { appUrl } from "@/lib/app-url";
import { getDoc } from "@/lib/cms/content";
import { c } from "@/lib/theme";

/**
 * L'image que montrent WhatsApp, LinkedIn ou Slack quand on partage un lien.
 *
 * Sans elle, un lien vers PinAI s'affichait en texte gris : le site pouvait
 * bien exister, il n'avait aucun visage. Elle est dessinée ici plutôt que
 * chargée : le titre suit ce qui est écrit dans la console, et il n'y a pas
 * de fichier à refaire quand il change.
 *
 * Posée à la racine de `app`, elle sert de repli à toutes les pages.
 */

export const alt = "PinAI, l'assistant qui ne repart pas de zéro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const site = await getDoc<{ metaTitle: string; metaDescription: string }>(
    "site",
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: c.paper,
          padding: 72,
          // Le trait d'encre des maquettes, à l'échelle de l'image.
          border: `14px solid ${c.ink}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <svg width="96" height="96" viewBox="0 0 512 512">
            <path
              d="M256 54C149 54 66 125 66 215c0 54 29 102 76 132l-30 89c-4 13 10 23 22 16l87-50c11 2 23 4 35 4 107 0 190-71 190-161S363 54 256 54Z"
              fill={c.accent}
              stroke={c.ink}
              strokeWidth={20}
              strokeLinejoin="round"
            />
            <circle cx="176" cy="220" r="34" fill={c.ink} />
            <circle cx="256" cy="220" r="34" fill={c.ink} />
            <circle cx="336" cy="220" r="34" fill={c.ink} />
          </svg>
          <span style={{ fontSize: 64, fontWeight: 600, color: c.ink }}>
            {site.metaTitle}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 40,
            lineHeight: 1.3,
            color: c.ink,
            maxWidth: 950,
          }}
        >
          {site.metaDescription}
        </div>

        <div style={{ display: "flex", fontSize: 28, color: c.muted }}>
          {new URL(appUrl()).host} — fait en Valais, hébergé chez nous
        </div>
      </div>
    ),
    size,
  );
}
