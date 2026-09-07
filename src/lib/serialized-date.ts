/** Date après un passage dans le cache JSON de Next : une Date devient une chaîne. */
export type MaybeDate = Date | string | null;

/** Reconstruit une date utilisable, ou renvoie null si la valeur est invalide. */
export function toDate(value: MaybeDate): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
