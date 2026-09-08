/**
 * Comparaison de deux notes de mémoire sur le fond plutôt qu'au mot près.
 *
 * Deux décisions en dépendent, et toutes deux sont irréversibles du point de
 * vue de l'utilisateur : effacer la note que le modèle désigne par
 * `<oublie>`, et refuser une note qui redirait ce qui est déjà là. Se tromper
 * dans un sens perd un souvenir, dans l'autre empile dix reformulations du
 * même fait.
 *
 * Ces fonctions sont pures et sans dépendance : c'est ce qui les rend
 * testables, et elles sont couvertes par `similarite.test.ts`.
 */

/** Accents, ponctuation et casse ne comptent pas. */
export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Les mots porteurs de sens : les courts ne discriminent rien. */
function motsUtiles(normalise: string): Set<string> {
  return new Set(normalise.split(" ").filter((m) => m.length > 3));
}

/**
 * Part des mots de `reference` que l'on retrouve dans `autre`, entre 0 et 1.
 *
 * La mesure n'est volontairement pas symétrique : c'est la référence qui pose
 * la question. Pour un oubli, la référence est ce que le modèle désigne — on
 * demande « ai-je une note qui dit cela ? », et non l'inverse.
 */
export function recouvrement(reference: string, autre: string): number {
  const a = normaliser(reference);
  const b = normaliser(autre);
  if (!a) return 0;
  if (a === b) return 1;

  const mots = motsUtiles(a);
  if (mots.size === 0) return 0;

  let communs = 0;
  const siens = motsUtiles(b);
  for (const m of mots) if (siens.has(m)) communs += 1;
  return communs / mots.size;
}

/**
 * En dessous, on ne sait pas de quelle note le modèle parle : ne rien effacer
 * vaut mieux qu'effacer la mauvaise.
 */
export const SEUIL_OUBLI = 0.6;
/** Au-dessus, la note nouvelle ne dit rien de plus que l'ancienne. */
export const SEUIL_DOUBLON = 0.7;

/** La note candidate redit-elle l'une de celles déjà retenues ? */
export function estDoublon(candidate: string, existantes: string[]): boolean {
  if (!normaliser(candidate)) return true;
  return existantes.some(
    (e) =>
      recouvrement(candidate, e) > SEUIL_DOUBLON ||
      recouvrement(e, candidate) > SEUIL_DOUBLON,
  );
}
