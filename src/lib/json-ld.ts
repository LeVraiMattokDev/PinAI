/**
 * Sérialisation d'un bloc JSON-LD pour insertion dans la page.
 *
 * Séparé de `donnees-structurees.ts`, qui parle au serveur : ici tout est pur,
 * donc testable — et c'est la ligne qu'il faut surtout ne pas casser.
 *
 * Les valeurs balisées viennent en partie du contenu éditable depuis la
 * console : questions de la FAQ, descriptions, titres d'articles. Une chaîne
 * contenant une balise de fermeture fermerait le bloc et ferait passer la
 * suite pour du HTML. On échappe donc tout `<`.
 *
 * Attention à l'écriture : le remplacement doit produire les six caractères
 * `<`, pas le caractère `<`. Écrit avec une seule barre oblique inverse,
 * TypeScript y lit la séquence d'échappement et le remplacement ne fait plus
 * rien — c'est silencieux, et c'est exactement ce que le test ci-contre
 * empêche.
 */
const ECHAPPE_INFERIEUR = "\\u003c";

export function jsonLd(donnees: object): string {
  return JSON.stringify(donnees).replaceAll("<", ECHAPPE_INFERIEUR);
}
