/**
 * Lecture des variables d'environnement facultatives.
 *
 * `process.env.X ?? repli` ne retombe sur le repli que si la variable est
 * absente. Or le `.env` écrit par l'installation les pose toutes, et les pose
 * vides quand la question est restée sans réponse : `OPENROUTER_UTILITY_MODEL=""`
 * est une chaîne vide, pas une absence. Le repli ne jouait donc jamais.
 *
 * Ce n'est pas une hypothèse : le modèle des tâches internes partait vide chez
 * OpenRouter, qui répondait « No models provided », 400. Le chat n'en montrait
 * rien — chaque assistant porte son propre modèle — et la panne dormait sur le
 * seul chemin que personne n'emprunte au quotidien, l'import de mémoire.
 *
 * Une variable vide vaut donc une variable absente : c'est ce que veut dire un
 * champ laissé en blanc dans un formulaire d'installation.
 *
 * Pas de `server-only` : ces valeurs se lisent aussi hors de la couche React.
 */

/** Une variable de texte, ou `undefined` si elle est vide ou absente. */
export function texteEnv(nom: string): string | undefined {
  const valeur = process.env[nom]?.trim();
  return valeur ? valeur : undefined;
}

/**
 * Un nombre de configuration, et son repli.
 *
 * `Number("")` vaut zéro, et non `NaN` : une variable vide ne donnait pas une
 * valeur absurde qu'on aurait vue tout de suite, mais un zéro plausible — un
 * pool de zéro connexion, ou un quota de zéro jeton qui se lit « illimité ».
 */
export function nombreEnv(nom: string, repli: number): number {
  const brut = texteEnv(nom);
  if (brut === undefined) return repli;
  const valeur = Number(brut);
  return Number.isFinite(valeur) ? valeur : repli;
}
