/**
 * Le lapin-bulle : la silhouette exacte du logo (une bulle de discussion,
 * une oreille dressée, une oreille pliée), à qui l'on donne un visage.
 *
 * Pas de bras ni de nouveau style : il s'exprime par les oreilles et les
 * yeux, et reprend l'orange et le contour brun du logo pour ne jamais
 * paraître venir d'une autre marque. Chaque pose correspond à un état précis
 * de l'application ; les animations vivent dans globals.css (mascotte-*) et
 * s'arrêtent sous `prefers-reduced-motion`.
 *
 * Composant sans état : il se rend aussi bien côté serveur (404) que dans
 * l'app.
 */

export type PoseMascotte = "attend" | "reflechit" | "dort" | "souffle" | "cherche" | "travaille" | "bravo";

const CONTOUR = "#2B1911";
const ORANGE = "#EE7A45";
const JOUES = "#F6A27E";
const SIGNATURE = "#E2734F";

const OREILLES = {
  dressee: { d: "M64,88 C50,62 40,32 47,17 C54,4 71,12 78,32 C84,50 90,70 93,80 Z", pli: "M60,74 C54,54 50,34 54,25 C60,32 66,52 72,74" },
  dresseeD: { d: "M107,80 C111,60 118,34 129,19 C139,7 154,15 151,31 C149,50 139,70 133,86 Z", pli: "M126,30 C120,46 116,62 114,76" },
  plieeD: { d: "M108,80 C112,60 117,42 125,31 C131,23 144,25 157,33 C168,40 176,49 171,55 C161,58 147,52 139,46 C135,56 132,68 130,82 Z", pli: "M131,40 L140,46" },
  tombeeG: { d: "M80,80 C54,68 22,78 10,108 C4,126 15,134 25,123 C35,110 48,100 66,100 Z", pli: "M50,82 C34,88 24,100 18,114" },
  tombeeD: { d: "M120,80 C146,68 178,78 190,108 C196,126 185,134 175,123 C165,110 152,100 134,100 Z", pli: "M150,82 C166,88 176,100 182,114" },
} as const;

const CORPS = "M100,68 C136,68 164,90 164,120 C164,150 136,172 100,172 C92,172 84,171 77,168 L40,188 L56,158 C44,148 36,135 36,120 C36,90 64,68 100,68 Z";

type Oreille = keyof typeof OREILLES;
type Yeux = "ouverts" | "haut" | "bas" | "fermes" | "mi" | "joie";
type Bouche = "sourire" | "o" | "plate" | "grand" | "aucune";

const POSES: Record<PoseMascotte, { g: Oreille; d: Oreille; fremit?: boolean; yeux: Yeux; bouche: Bouche }> = {
  attend: { g: "dressee", d: "plieeD", fremit: true, yeux: "ouverts", bouche: "sourire" },
  reflechit: { g: "dressee", d: "plieeD", fremit: true, yeux: "haut", bouche: "o" },
  dort: { g: "tombeeG", d: "tombeeD", yeux: "fermes", bouche: "aucune" },
  souffle: { g: "dressee", d: "plieeD", fremit: true, yeux: "mi", bouche: "sourire" },
  cherche: { g: "dressee", d: "dresseeD", yeux: "ouverts", bouche: "plate" },
  travaille: { g: "dressee", d: "dresseeD", yeux: "bas", bouche: "plate" },
  bravo: { g: "dressee", d: "dresseeD", yeux: "joie", bouche: "grand" },
};

function OreilleSvg({ cle, fremit }: { cle: Oreille; fremit?: boolean }) {
  const o = OREILLES[cle];
  return (
    <g className={fremit ? "mascotte-oreille" : undefined}>
      <path d={o.d} fill={CONTOUR} stroke={CONTOUR} strokeWidth={12} strokeLinejoin="round" />
      <path d={o.d} fill={ORANGE} />
      <path d={o.pli} fill="none" stroke={CONTOUR} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function YeuxSvg({ type }: { type: Yeux }) {
  const reflet = (x: number, y: number) => <circle cx={x} cy={y} r={1.8} fill="#fff" />;
  switch (type) {
    case "ouverts":
    case "haut": {
      const dy = type === "haut" ? -4 : 0;
      const dx = type === "haut" ? 3 : 0;
      return (
        <>
          <g className="mascotte-cligne">
            <ellipse cx={82 + dx} cy={114 + dy} rx={5.5} ry={7.5} fill={CONTOUR} />
            <ellipse cx={118 + dx} cy={114 + dy} rx={5.5} ry={7.5} fill={CONTOUR} />
          </g>
          {reflet(84 + dx, 111 + dy)}
          {reflet(120 + dx, 111 + dy)}
        </>
      );
    }
    case "bas":
      return (
        <g className="mascotte-cligne">
          <ellipse cx={82} cy={119} rx={5.5} ry={6.5} fill={CONTOUR} />
          <ellipse cx={118} cy={119} rx={5.5} ry={6.5} fill={CONTOUR} />
        </g>
      );
    case "fermes":
      return <path d="M75,116 Q82,121 89,116 M111,116 Q118,121 125,116" fill="none" stroke={CONTOUR} strokeWidth={3.5} strokeLinecap="round" />;
    case "mi":
      return (
        <>
          <path d="M75,114 L89,114 M111,114 L125,114" stroke={CONTOUR} strokeWidth={3.5} strokeLinecap="round" />
          <path d="M76,114 Q82,121 88,114 Z M112,114 Q118,121 124,114 Z" fill={CONTOUR} />
        </>
      );
    case "joie":
      return <path d="M75,118 Q82,108 89,118 M111,118 Q118,108 125,118" fill="none" stroke={CONTOUR} strokeWidth={3.5} strokeLinecap="round" />;
  }
}

function BoucheSvg({ type }: { type: Bouche }) {
  switch (type) {
    case "sourire":
      return <path d="M93,130 Q100,136 107,130" fill="none" stroke={CONTOUR} strokeWidth={3} strokeLinecap="round" />;
    case "o":
      return <ellipse cx={102} cy={132} rx={3} ry={3.6} fill={CONTOUR} />;
    case "plate":
      return <path d="M95,132 L105,132" stroke={CONTOUR} strokeWidth={3} strokeLinecap="round" />;
    case "grand":
      return (
        <>
          <path d="M90,128 Q100,142 110,128 Z" fill={CONTOUR} />
          <path d="M95,134 Q100,138 105,134" fill="#E85A4F" />
        </>
      );
    case "aucune":
      return null;
  }
}

/** Ce que la pose tient ou montre autour d'elle. */
function Accessoire({ pose }: { pose: PoseMascotte }) {
  switch (pose) {
    case "reflechit":
      return (
        <g transform="translate(140,40)">
          <rect width={46} height={24} rx={12} fill="#2E2E2C" />
          {[12, 23, 34].map((x, i) => (
            <circle key={x} className="mascotte-point" style={{ animationDelay: `${i * 0.15}s` }} cx={x} cy={12} r={3.5} fill={SIGNATURE} />
          ))}
        </g>
      );
    case "dort":
      return (
        <g fill="#A3A19C" fontWeight={700} fontFamily="var(--font-sans), sans-serif">
          <text className="mascotte-z" x={150} y={70} fontSize={22}>z</text>
          <text className="mascotte-z" style={{ animationDelay: "1.4s" }} x={164} y={52} fontSize={16}>z</text>
        </g>
      );
    case "souffle":
      return (
        <g transform="translate(128,136)">
          <path d="M0,0 h30 v22 a8,8 0 0 1 -8,8 h-14 a8,8 0 0 1 -8,-8 Z" fill="#ECEBE8" stroke={CONTOUR} strokeWidth={4} strokeLinejoin="round" />
          <path d="M30,6 a7,7 0 0 1 0,13" fill="none" stroke={CONTOUR} strokeWidth={4} />
          <path className="mascotte-vapeur" d="M9,-6 q-4,-6 0,-12 M19,-6 q-4,-6 0,-12" fill="none" stroke="#A3A19C" strokeWidth={2.5} strokeLinecap="round" />
        </g>
      );
    case "cherche":
      return (
        <g className="mascotte-loupe">
          <circle cx={120} cy={114} r={17} fill="rgba(255,255,255,0.18)" stroke={CONTOUR} strokeWidth={5} />
          <path d="M132,127 L150,148" stroke={CONTOUR} strokeWidth={8} strokeLinecap="round" />
        </g>
      );
    case "travaille":
      return (
        <g className="mascotte-tape">
          <path d="M74,172 h52 l-4,-26 h-44 Z" fill="#232321" stroke={CONTOUR} strokeWidth={4.5} strokeLinejoin="round" />
          <circle cx={100} cy={159} r={3.5} fill={SIGNATURE} />
          <rect x={64} y={170} width={72} height={8} rx={4} fill="#3A3A37" stroke={CONTOUR} strokeWidth={4.5} />
        </g>
      );
    default:
      return null;
  }
}

function Confettis() {
  const pieces: [number, number, string, number][] = [
    [30, 30, SIGNATURE, 0],
    [168, 40, "#ECEBE8", 0.6],
    [150, 20, JOUES, 1.1],
    [52, 18, "#ECEBE8", 1.6],
  ];
  return (
    <>
      {pieces.map(([x, y, couleur, delai]) => (
        <rect key={`${x}-${y}`} className="mascotte-confetti" style={{ animationDelay: `${delai}s` }} x={x} y={y} width={7} height={4} fill={couleur} />
      ))}
    </>
  );
}

export function Mascotte({
  pose = "attend",
  taille = 120,
  libelle,
  anime = true,
}: {
  pose?: PoseMascotte;
  taille?: number;
  /** Décrit la scène pour un lecteur d'écran ; sans libellé, l'image est décorative. */
  libelle?: string;
  anime?: boolean;
}) {
  const p = POSES[pose];
  return (
    <svg
      viewBox="0 0 200 200"
      width={taille}
      height={taille}
      className={anime ? "mascotte" : "mascotte mascotte-fixe"}
      role={libelle ? "img" : undefined}
      aria-label={libelle}
      aria-hidden={libelle ? undefined : true}
      style={{ display: "block", flex: "none", overflow: "visible" }}
    >
      {pose === "bravo" ? <Confettis /> : null}
      <OreilleSvg cle={p.g} />
      <OreilleSvg cle={p.d} fremit={p.fremit} />
      <g className="mascotte-respire">
        <path d={CORPS} fill={CONTOUR} stroke={CONTOUR} strokeWidth={12} strokeLinejoin="round" />
        <path d={CORPS} fill={ORANGE} />
        <ellipse cx={70} cy={128} rx={7} ry={4} fill={JOUES} />
        <ellipse cx={130} cy={128} rx={7} ry={4} fill={JOUES} />
        <YeuxSvg type={p.yeux} />
        <BoucheSvg type={p.bouche} />
      </g>
      <Accessoire pose={pose} />
    </svg>
  );
}
