export type ImageQuota = {
  limit: number;
  used: number;
  /** Images encore disponibles pour la période en cours. */
  remaining: number;
  exceeded: boolean;
};

/**
 * Etat d'un quota d'images. Contrairement au quota de tokens, zéro ne veut
 * pas dire « illimité » : un forfait doit explicitement inclure des images.
 */
export function imageQuotaState(limit: number, used: number): ImageQuota {
  const remaining = Math.max(0, limit - used);
  return { limit, used, remaining, exceeded: remaining === 0 };
}
