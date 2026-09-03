/**
 * Lecture d'une image reçue en data URL.
 *
 * Ce qui arrive du navigateur est une chaîne, et rien de plus : on ne la
 * range en base qu'après avoir vérifié qu'elle a bien la forme annoncée, un
 * type d'image qu'on accepte, et une taille tenable. Sans quoi n'importe quel
 * texte de deux mégaoctets passerait pour une photo.
 *
 * Pur et sans dépendance, donc testable — c'est le genre de contrôle qui ne
 * se relit pas à l'œil.
 */

/** Ce qu'un appareil photo produit, et que les navigateurs savent réduire. */
export const TYPES_IMAGE = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

/**
 * Une photo réduite par le navigateur pèse deux à trois cents kilooctets.
 * Cette borne laisse de la marge sans ouvrir la porte à un envoi de plusieurs
 * mégaoctets — la valeur est en caractères de base64, ce que la base stocke.
 */
export const MAX_CARACTERES_IMAGE = 1_400_000;

export type ImageLue =
  | { ok: true; type: string; octets: Buffer }
  | { ok: false; motif: string };

/** Découpe une data URL, sans rien décoder. */
function decouper(valeur: string) {
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(
    valeur.trim(),
  );
  return m ? { type: m[1].toLowerCase(), base64: m[2] } : null;
}

/** La chaîne est-elle une image acceptable ? Sans la décoder. */
export function imageAcceptable(valeur: unknown): string | null {
  if (typeof valeur !== "string" || valeur.length === 0) {
    return "Aucune image reçue.";
  }
  if (valeur.length > MAX_CARACTERES_IMAGE) {
    return "L'image est trop lourde.";
  }
  const morceaux = decouper(valeur);
  if (!morceaux) return "Ce n'est pas une image.";
  if (!TYPES_IMAGE.includes(morceaux.type as (typeof TYPES_IMAGE)[number])) {
    return "Format d'image non accepté : envoyez un JPEG ou un PNG.";
  }
  return null;
}

/** Décode une data URL déjà validée, pour la servir telle quelle. */
export function lireImage(valeur: string): ImageLue {
  const motif = imageAcceptable(valeur);
  if (motif) return { ok: false, motif };

  const morceaux = decouper(valeur);
  if (!morceaux) return { ok: false, motif: "Ce n'est pas une image." };

  try {
    return {
      ok: true,
      type: morceaux.type,
      octets: Buffer.from(morceaux.base64, "base64"),
    };
  } catch {
    return { ok: false, motif: "Image illisible." };
  }
}
