/**
 * Les bornes du contexte reçu par l'API.
 *
 * Un client agentique — un éditeur, un assistant de code — ouvre sa requête
 * par une consigne système de plusieurs dizaines de milliers de caractères :
 * outils, conventions, extraits de fichiers. La borne précédente de 20 000
 * caractères sur `instructions` refusait ces clients dès le premier appel, avec
 * le message anglais par défaut de Zod puisque aucun n'était donné.
 *
 * Il n'y a donc plus qu'un seul budget, celui du contexte entier : consignes et
 * conversation comptent ensemble, parce que c'est leur somme que le fournisseur
 * doit tenir, et un message unique le dit. Les bornes par champ restent, mais
 * au niveau du total : elles ne servent plus qu'à arrêter un corps absurde
 * avant de l'agréger.
 *
 * Règle pure, sans base ni réseau : c'est la couche où une borne se vérifie en
 * test plutôt qu'en production.
 */

/** Environ 100 000 jetons, de quoi laisser la sortie dans une fenêtre de 128k. */
export const LIMITE_CONTEXTE = 400_000;

/** Assez pour une longue session d'agent, pas pour un corps sans fin. */
export const LIMITE_MESSAGES = 400;

export const MESSAGE_CONTEXTE_TROP_LONG =
  "Le contexte dépasse 400 000 caractères. Réduisez la conversation ou les consignes.";

export const MESSAGE_TROP_DE_MESSAGES =
  "La conversation dépasse 400 messages. Résumez-la ou commencez-en une nouvelle.";

export type ContexteRecu = {
  instructions?: string | null;
  input: string | ReadonlyArray<{
    content?: string | null;
    tool_calls?: ReadonlyArray<{ function: { name: string; arguments?: string } }>;
  }>;
  /** Les outils déclarés : le modèle les lit, ils occupent son contexte. */
  tools?: unknown;
};

/** Ce que pèse la requête : consignes, appels d'outils et déclarations compris. */
export function longueurDuContexte({ instructions, input, tools }: ContexteRecu): number {
  const conversation = typeof input === "string"
    ? input.length
    : input.reduce((somme, message) => somme
      + (message.content?.length ?? 0)
      + (message.tool_calls ?? []).reduce((appels, appel) =>
        appels + appel.function.name.length + (appel.function.arguments?.length ?? 0), 0), 0);
  const declarations = tools == null ? 0 : JSON.stringify(tools).length;
  return conversation + (instructions?.length ?? 0) + declarations;
}

export function contexteTropLong(contexte: ContexteRecu): boolean {
  return longueurDuContexte(contexte) > LIMITE_CONTEXTE;
}
