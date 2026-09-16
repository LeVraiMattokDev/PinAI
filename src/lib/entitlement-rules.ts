/** Règle pure, partagée par la résolution serveur et ses tests. */
export function betterPlan<T extends { budgetMensuelCents: number; priceMonthlyCents: number }>(
  current: T | null,
  candidate: T,
) {
  if (!current) return candidate;
  const currentQuota = current.budgetMensuelCents === 0 ? Number.MAX_SAFE_INTEGER : current.budgetMensuelCents;
  const candidateQuota = candidate.budgetMensuelCents === 0 ? Number.MAX_SAFE_INTEGER : candidate.budgetMensuelCents;
  if (candidateQuota !== currentQuota) return candidateQuota > currentQuota ? candidate : current;
  return candidate.priceMonthlyCents > current.priceMonthlyCents ? candidate : current;
}
