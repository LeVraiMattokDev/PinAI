/** « 12 € », « 9,60 € » — les montants sont stockés en centimes. */
export function formatPrice(cents: number, currency: string) {
  const symbol =
    currency === "EUR" ? "€" : currency === "CHF" ? "CHF" : currency;
  const amount = cents / 100;
  const text = Number.isInteger(amount)
    ? String(amount)
    : amount.toFixed(2).replace(".", ",");
  return `${text} ${symbol}`;
}
