/** Règle pure, partagée par la résolution serveur et ses tests. */
export function betterPlan<T extends { tokenQuota: number; priceMonthlyCents: number }>(
  current: T | null,
  candidate: T,
) {
  if (!current) return candidate;
  const currentQuota = current.tokenQuota === 0 ? Number.MAX_SAFE_INTEGER : current.tokenQuota;
  const candidateQuota = candidate.tokenQuota === 0 ? Number.MAX_SAFE_INTEGER : candidate.tokenQuota;
  if (candidateQuota !== currentQuota) return candidateQuota > currentQuota ? candidate : current;
  return candidate.priceMonthlyCents > current.priceMonthlyCents ? candidate : current;
}
