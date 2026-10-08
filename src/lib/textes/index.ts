import type { Langue } from "@/lib/langue-rules";

/**
 * Les textes d'une zone de l'interface, dans les deux langues.
 *
 * Le français donne la forme, l'anglais doit la reprendre à l'identique
 * (`NoInfer`) : une clé oubliée ou en trop casse le typecheck au lieu de
 * laisser un trou à l'écran. Une zone par fichier, à côté des composants qui
 * s'en servent, pour qu'une traduction n'en touche jamais une autre.
 *
 * Les valeurs peuvent être des fonctions quand une phrase dépend d'un nombre
 * ou d'un nom : l'ordre des mots n'est pas le même d'une langue à l'autre.
 */
export function textes<T>(fr: T, en: NoInfer<T>): Record<Langue, T> {
  return { fr, en };
}

export type Zone<T> = Record<Langue, T>;
