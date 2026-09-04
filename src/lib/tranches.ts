/**
 * Découpe d'un texte long en tranches, pour un modèle qui ne peut pas tout
 * avaler d'un coup.
 *
 * Un import de mémoire peut faire quelques milliers de caractères comme
 * quelques dizaines de milliers : personne ne devrait avoir à couper son texte
 * en deux à la main parce que la fenêtre du modèle est ce qu'elle est. On
 * découpe donc ici, et l'utilisateur colle tout.
 *
 * La coupe tombe sur une fin de ligne, jamais au milieu d'une phrase : une
 * note coupée en deux donne deux demi-faits, et le tri en tirerait deux notes
 * fausses plutôt qu'une vraie. À défaut de ligne — un pavé sans retour — on
 * coupe sur une espace, et en dernier recours au caractère près.
 *
 * Pur et sans dépendance : c'est du texte qui entre, du texte qui sort.
 */

/** Cherche où couper avant `limite`, en préférant la coupure la plus propre. */
function pointDeCoupe(texte: string, limite: number): number {
  // On ne recule pas indéfiniment : sur un texte sans aucun retour à la ligne,
  // remonter jusqu'au début rendrait des tranches minuscules et multiplierait
  // les appels. Au-delà d'un quart de tranche perdu, on coupe plus bas.
  const plancher = Math.floor(limite * 0.75);

  const ligne = texte.lastIndexOf("\n", limite);
  if (ligne >= plancher) return ligne + 1;

  const espace = texte.lastIndexOf(" ", limite);
  if (espace >= plancher) return espace + 1;

  return limite;
}

/**
 * Rend les tranches successives du texte, chacune d'au plus `limite`
 * caractères. Un texte plus court que la limite ressort tel quel, en une
 * tranche — le cas courant ne paie donc rien pour le cas rare.
 */
export function decouper(texte: string, limite: number): string[] {
  if (limite <= 0) return [texte];

  const tranches: string[] = [];
  let reste = texte;

  while (reste.length > limite) {
    const coupe = pointDeCoupe(reste, limite);
    const tranche = reste.slice(0, coupe).trim();
    if (tranche) tranches.push(tranche);
    reste = reste.slice(coupe);
  }

  const derniere = reste.trim();
  if (derniere) tranches.push(derniere);

  // Un texte entièrement blanc ne rend pas un tableau vide : l'appelant
  // attend au moins une tranche, et c'est à lui de juger qu'elle ne dit rien.
  return tranches.length > 0 ? tranches : [texte];
}
