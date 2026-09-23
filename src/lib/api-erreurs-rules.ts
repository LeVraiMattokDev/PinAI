import { z } from "zod";

/**
 * Les refus de requête communs aux deux dialectes de l'API.
 *
 * Règle pure pour que les deux routes et leurs tests partagent le même code :
 * un message ou un champ `param` qui divergerait d'une porte à l'autre ne se
 * verrait qu'en production.
 */

/**
 * Ce qu'une porte fait du corps reçu avant la génération : le laisser tel
 * quel, le traduire depuis un autre dialecte, ou refuser la requête.
 */
export type Preparation = { corps: unknown } | { refus: Response };

/** Une erreur 400 qui nomme le champ en cause, comme le font les clients OpenAI. */
export function requeteInvalide(message: string, param?: string) {
  return Response.json(
    { error: { message: param ? `${param} : ${message}` : message, type: "invalid_request_error", ...(param ? { param } : {}) } },
    { status: 400, headers: { "Cache-Control": "private, no-store" } },
  );
}

/** Les messages de Zod, en français : ils sont lus tels quels par les développeurs. */
export const erreursEnFrancais = { error: z.locales.fr().localeError };

/** Le premier défaut d'un corps refusé, avec le chemin du champ en cause. */
export function refusDeValidation(error: z.ZodError) {
  const issue = error.issues[0];
  return requeteInvalide(issue?.message ?? "Requête invalide.", issue?.path.join(".") || undefined);
}
