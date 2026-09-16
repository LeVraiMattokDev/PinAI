/**
 * Ce que le corps d'un PATCH contenait vraiment.
 *
 * En Zod 4, `.partial()` rend les clés optionnelles mais **conserve** les
 * `.default()` du schéma : un corps qui ne porte qu'un champ ressort enrichi
 * de toutes les valeurs par défaut. Écrire ce résultat tel quel remettrait à
 * zéro les champs que l'appelant n'a jamais mentionnés — et sur un forfait,
 * `budgetMensuelCents: 0` signifie « illimité ».
 *
 * On ne retient donc que les clés effectivement reçues. Les valeurs, elles,
 * restent celles que Zod a validées et converties.
 */
export function champsRecus<T extends object>(
  valide: T,
  brut: unknown,
): Partial<T> {
  if (brut === null || typeof brut !== "object") return {};
  const recu = brut as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(valide).filter(([cle]) => cle in recu),
  ) as Partial<T>;
}
