/**
 * Les appels d'outils, du fragment de flux à l'appel complet.
 *
 * L'API refusait `tools` : un client agentique — un éditeur, un assistant de
 * code — n'a alors plus rien à faire de PinAI, puisque tout son travail passe
 * par des outils qu'il exécute lui-même. Les accepter suppose de savoir
 * recoudre ce que le fournisseur envoie en morceaux : un appel arrive sur
 * plusieurs événements SSE, l'identifiant et le nom dans le premier, les
 * arguments en tranches de JSON dans les suivants, chaque appel repéré par son
 * `index`.
 *
 * Règle pure, sans base ni réseau : c'est la couche où un recollage manqué se
 * voit en test plutôt qu'en argument JSON tronqué chez le client.
 */

/** Un appel complet, dans la forme que les clients attendent. */
export type AppelOutil = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

/** Ce qu'un événement de flux porte : n'importe quelle partie d'un appel. */
export type FragmentAppelOutil = {
  index?: number | null;
  id?: string | null;
  type?: string | null;
  function?: { name?: string | null; arguments?: string | null } | null;
};

/** Un appel en cours de recollage, tant que le flux n'est pas terminé. */
export type AppelPartiel = { id: string; nom: string; arguments: string };

const VIDE: AppelPartiel = { id: "", nom: "", arguments: "" };

/**
 * Ajoute des fragments à ce qui est déjà recollé.
 *
 * `index` est la seule chose qui relie deux fragments du même appel ; sans lui,
 * le fragment prolonge le dernier appel ouvert, ce que font les fournisseurs
 * qui n'envoient jamais qu'un appel à la fois. Le nom n'est pris qu'une fois :
 * un fournisseur qui le répète à chaque fragment doublerait le nom de la
 * fonction, et l'outil deviendrait introuvable côté client.
 */
export function fusionnerFragments(
  partiels: readonly AppelPartiel[],
  fragments: readonly FragmentAppelOutil[] | null | undefined,
): AppelPartiel[] {
  if (!fragments?.length) return [...partiels];
  const recolles = [...partiels];
  for (const fragment of fragments) {
    const position = typeof fragment.index === "number" && fragment.index >= 0
      ? fragment.index
      : Math.max(0, recolles.length - 1);
    const actuel = recolles[position] ?? VIDE;
    recolles[position] = {
      id: actuel.id || fragment.id || "",
      nom: actuel.nom || fragment.function?.name || "",
      arguments: actuel.arguments + (fragment.function?.arguments ?? ""),
    };
  }
  return recolles;
}

/**
 * Les appels terminés, prêts à repartir vers le client.
 *
 * Un appel sans nom n'est pas un appel : c'est un `index` que le fournisseur a
 * ouvert sans jamais le remplir, et le transmettre ferait échouer le client sur
 * un outil anonyme. Des arguments vides deviennent `{}`, parce que tout client
 * les passe à `JSON.parse`. L'identifiant est fourni de l'extérieur pour les
 * fournisseurs qui l'omettent — un client doit pouvoir rattacher son résultat
 * à quelque chose au tour suivant.
 */
export function appelsAssembles(
  partiels: readonly AppelPartiel[],
  identifiant: (position: number) => string,
): AppelOutil[] {
  const appels: AppelOutil[] = [];
  partiels.forEach((partiel, position) => {
    if (!partiel?.nom) return;
    appels.push({
      id: partiel.id || identifiant(position),
      type: "function",
      function: { name: partiel.nom, arguments: partiel.arguments.trim() || "{}" },
    });
  });
  return appels;
}

/** Les appels d'une réponse complète, normalisés comme ceux d'un flux. */
export function appelsDuMessage(
  brut: unknown,
  identifiant: (position: number) => string,
): AppelOutil[] {
  if (!Array.isArray(brut)) return [];
  const partiels = brut.map((appel): AppelPartiel => {
    const fragment = (appel ?? {}) as FragmentAppelOutil;
    return {
      id: fragment.id ?? "",
      nom: fragment.function?.name ?? "",
      arguments: fragment.function?.arguments ?? "",
    };
  });
  return appelsAssembles(partiels, identifiant);
}

/**
 * La raison d'arrêt annoncée au client.
 *
 * Plusieurs fournisseurs renvoient des appels d'outils en annonçant `stop`. Un
 * client agentique lit `finish_reason` pour savoir s'il doit exécuter puis
 * relancer : avec `stop`, il affiche une réponse vide et s'arrête là.
 */
export function raisonDArret(finish: string | null | undefined, appels: readonly AppelOutil[]): string {
  if (appels.length > 0) return "tool_calls";
  return finish ?? "stop";
}
