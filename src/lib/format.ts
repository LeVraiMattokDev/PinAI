/** Espace fine insécable : le séparateur de milliers du français. */
const SEPARATEUR = " ";

/**
 * « 2 812 488 » — séparateur de milliers, identique partout.
 *
 * On n'utilise pas `toLocaleString("fr-CH")` : le résultat ne dépend pas de la
 * locale demandée mais des données ICU compilées dans le moteur. Un serveur
 * Node en `small-icu` rend « 2,812,488 » (repli en-US), une version d'ICU plus
 * ancienne sépare avec U+00A0 au lieu de U+202F, et `--without-intl` ne sépare
 * pas du tout. Rendu dans un composant client, le moindre de ces écarts entre
 * le HTML du serveur et le navigateur casse l'hydratation : c'était la cause
 * de l'erreur React #418 observée à chaque chargement de /admin.
 *
 * Les dates échappent au problème parce qu'elles sont formatées côté serveur
 * puis passées en chaînes ; les nombres en étaient la seule exception.
 */
export function nombre(valeur: number) {
  if (!Number.isFinite(valeur)) return "0";

  const negatif = valeur < 0;
  const absolu = Math.abs(valeur);
  const brut = String(absolu);

  // Au-delà de 1e21, `String` bascule en notation exponentielle : la découpe
  // par milliers n'a plus de sens, on rend la valeur telle quelle.
  if (brut.includes("e")) return String(valeur);

  const [entier, decimales] = brut.split(".");
  const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATEUR);

  return `${negatif ? "-" : ""}${groupe}${decimales ? `,${decimales}` : ""}`;
}

/**
 * « 12 € », « 9,60 € » en français ; « €12 », « €9.60 » en anglais. Les
 * montants sont stockés en centimes.
 */
export function formatPrice(cents: number, currency: string, langue: "fr" | "en" = "fr") {
  const symbol =
    currency === "EUR" ? "€" : currency === "CHF" ? "CHF" : currency;
  const amount = cents / 100;
  const decimal = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  if (langue === "en") return symbol === "€" ? `€${decimal}` : `${symbol} ${decimal}`;
  return `${decimal.replace(".", ",")} ${symbol}`;
}

/**
 * « $3,22 » — un montant de modèles, stocké en micro-dollars.
 *
 * Les coûts des fournisseurs sont en dollars, jamais dans la monnaie des
 * forfaits : les mélanger dans un même symbole donnerait une marge fausse.
 * Réservé à la console ; l'utilisateur ne voit qu'un pourcentage.
 *
 * Sous le centime, deux décimales de plus : un message coûte un millième de
 * centime, et « $0,00 » sur toute une colonne ne dirait rien.
 */
export function dollars(micros: number) {
  if (!Number.isFinite(micros)) return "$0,00";
  const montant = micros / 1_000_000;
  const decimales = Math.abs(montant) < 0.01 && montant !== 0 ? 4 : 2;
  return `$${montant.toFixed(decimales).replace(".", ",")}`;
}

/**
 * « 12,40 € » — un montant de crédits API, stocké en micro-euros.
 *
 * Pendant de `dollars`, et distinct de `formatPrice` qui part de centimes et
 * porte la monnaie du forfait. Les trois coexistent parce que les trois
 * unités coexistent : les fournisseurs facturent en dollars, les forfaits en
 * centimes d'euro, les crédits en micro-euros.
 *
 * Sous le centime, deux décimales de plus : un appel coûte un millième de
 * centime, et « 0,00 € » sur toute une colonne ne dirait rien.
 */
export function euros(micros: number) {
  if (!Number.isFinite(micros)) return "0,00 €";
  const montant = micros / 1_000_000;
  const decimales = Math.abs(montant) < 0.01 && montant !== 0 ? 4 : 2;
  return `${montant.toFixed(decimales).replace(".", ",")} €`;
}
