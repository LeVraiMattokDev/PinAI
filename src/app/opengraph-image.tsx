import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { appUrl } from "@/lib/app-url";
import { c } from "@/lib/theme";

export const alt = "PinAI — L’IA qui garde le fil. Vos idées, vos projets, votre contexte.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Les ressources locales rendent l’aperçu indépendant de Google Fonts et de
// la base de données. Le texte court est propre à l’image ; la description
// SEO reste éditable dans la console, sans risquer de déborder ici.
const assets = Promise.all([
  readFile(join(process.cwd(), "assets/og/Newsreader-Medium.ttf")),
  readFile(join(process.cwd(), "assets/og/WorkSans-Regular.ttf")),
  readFile(join(process.cwd(), "assets/og/WorkSans-SemiBold.ttf")),
  readFile(join(process.cwd(), "public/icone-512.png"), "base64"),
]);

function Mark({ src, size: markSize }: { src: string; size: number }) {
  return (
    <div style={{ display: "flex", position: "relative", width: markSize, height: markSize }}>
      {/* ImageResponse attend une image brute, sans le composant next/image. */}
      <img src={src} width={markSize} height={markSize} alt="" />
      {[36.28, 48.72, 61.24].map((left) => (
        <div
          key={left}
          style={{
            position: "absolute",
            left: `${left - 4.147}%`,
            top: "53.433%",
            width: "8.294%",
            height: "8.294%",
            borderRadius: "50%",
            background: "#3A2015",
          }}
        />
      ))}
    </div>
  );
}

export default async function Image() {
  const [serif, regular, semibold, logo] = await assets;
  const logoSrc = `data:image/png;base64,${logo}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: c.paper,
          color: c.ink,
          fontFamily: "Work Sans",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 12, background: c.accent }} />

        <div style={{ display: "flex", position: "absolute", left: 64, top: 42, alignItems: "center", gap: 12 }}>
          <Mark src={logoSrc} size={64} />
          <span style={{ fontSize: 42, fontWeight: 600, letterSpacing: "-2px" }}>PinAI</span>
        </div>

        <div style={{ display: "flex", position: "absolute", right: 64, top: 58, alignItems: "center", gap: 12, fontSize: 20, color: c.muted }}>
          <svg width="22" height="22" viewBox="0 0 22 22">
            <rect width="22" height="22" rx="5" fill={c.accentDeep} />
            <path d="M9 5h4v4h4v4h-4v4H9v-4H5V9h4Z" fill={c.card} />
          </svg>
          <span>Pensé en Valais.</span>
        </div>

        <div style={{ display: "flex", position: "absolute", left: 72, top: 170, flexDirection: "column", fontFamily: "Newsreader", fontSize: 91, fontWeight: 500, lineHeight: 1.02, letterSpacing: "-3px" }}>
          <span>L’IA qui</span>
          <span style={{ color: c.accentDeep }}>garde le fil.</span>
        </div>

        <div style={{ display: "flex", position: "absolute", left: 76, top: 390, flexDirection: "column", fontSize: 27, lineHeight: 1.45, color: c.muted }}>
          <span>Vos idées. Vos projets.</span>
          <span>Une conversation qui continue.</span>
        </div>

        <div style={{ display: "flex", position: "absolute", left: 747, top: 137, width: 370, height: 370, borderRadius: "50%", background: c.blush }} />
        <div style={{ display: "flex", position: "absolute", left: 724, top: 114, width: 416, height: 416, borderRadius: "50%", border: "1.5px solid #DED5C6" }} />
        <div style={{ display: "flex", position: "absolute", left: 782, top: 131, transform: "rotate(8deg)" }}>
          <Mark src={logoSrc} size={304} />
        </div>

        <div style={{ display: "flex", position: "absolute", left: 734, top: 414, width: 386, height: 101, padding: "19px 23px", alignItems: "center", gap: 17, border: `2px solid ${c.ink}`, borderRadius: 18, background: c.card, boxShadow: `6px 6px 0 ${c.ink}`, transform: "rotate(-3deg)" }}>
          <div style={{ display: "flex", width: 43, height: 43, borderRadius: "50%", background: c.greenBg, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="25" height="25" viewBox="0 0 24 24">
              <path d="m5 12 4 4L19 6" fill="none" stroke={c.greenText} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <span style={{ fontSize: 23, fontWeight: 600 }}>Votre contexte, retenu.</span>
            <span style={{ fontSize: 18, color: c.muted }}>Une mémoire que vous pilotez.</span>
          </div>
        </div>

        <div style={{ display: "flex", position: "absolute", left: 76, right: 64, bottom: 35, paddingTop: 21, borderTop: "1px solid #DCD5C8", justifyContent: "space-between", alignItems: "center", fontSize: 21 }}>
          <span style={{ fontWeight: 600 }}>{new URL(appUrl()).host}</span>
          <span style={{ color: c.muted }}>Une création PinStudio</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Newsreader", data: serif, weight: 500, style: "normal" },
        { name: "Work Sans", data: regular, weight: 400, style: "normal" },
        { name: "Work Sans", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
