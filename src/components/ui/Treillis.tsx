import { c } from "@/lib/theme";

/**
 * Le treillis qui s'allume pendant que PinAI travaille : neuf points en
 * orbite, dans la couleur signature. Adapté de LatticeLoader (React Bits),
 * réduit à ce dont le chat a besoin — l'état « en cours », sans les
 * marques de fin : la réponse elle-même remplace l'indicateur.
 *
 * Les points s'allument par une seule animation CSS (`pinai-treillis`,
 * dans globals.css), décalée cellule par cellule : rien ne tourne en
 * JavaScript pendant l'attente.
 */

/** L'ordre d'allumage de l'orbite 3×3 ; le centre reste éteint. */
const ORBITE = [0, 1, 2, 7, null, 3, 6, 5, 4];
const PAS_MS = 108;
const CYCLE_MS = 864;

export function Treillis({ taille = 5, ecart = 2 }: { taille?: number; ecart?: number }) {
  return (
    <span
      aria-hidden
      style={{ display: "inline-flex", flexWrap: "wrap", flex: "none", width: taille * 3 + ecart * 2, gap: ecart }}
    >
      {ORBITE.map((rang, i) => (
        <span
          key={i}
          className={rang === null ? undefined : "pinai-treillis"}
          style={{
            width: taille,
            height: taille,
            borderRadius: "50%",
            background: c.signature,
            opacity: rang === null ? 0.08 : 0.18,
            boxShadow: rang === null ? undefined : `0 0 ${taille * 1.2}px ${c.signatureHalo}`,
            animationDuration: `${CYCLE_MS}ms`,
            animationDelay: rang === null ? undefined : `${rang * PAS_MS}ms`,
          }}
        />
      ))}
    </span>
  );
}
