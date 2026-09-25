/**
 * Traduction du dialecte OpenAI.
 *
 * Les clients du commerce — éditeurs, extensions, bibliothèques — savent tous
 * parler à `/v1/chat/completions` et à rien d'autre. Leur demander d'apprendre
 * le dialecte PinAI revient à n'être utilisable par aucun d'eux : c'est la
 * raison d'être de ce module.
 *
 * Règle pure, sans base ni réseau, pour la même raison que les autres
 * `*-rules` : c'est la couche où une erreur de traduction se voit en test.
 */

import { appelsDuMessage, type AppelOutil } from "@/lib/tool-calls-rules";

/** Ce qu'un client peut mettre dans `content` : une chaîne, ou des morceaux. */
export type ContenuOpenAI =
  | string
  | Array<{ type?: string; text?: string } | null>
  | null
  | undefined;

export type MessageOpenAI = {
  role: string;
  content?: ContenuOpenAI;
  /** Les appels que le modèle avait décidés, que le client rejoue au tour suivant. */
  tool_calls?: unknown;
  /** L'appel auquel un message `tool` apporte son résultat. */
  tool_call_id?: string | null;
};

/**
 * Le texte d'un message.
 *
 * Les clients récents envoient `content` en tableau de morceaux typés, les
 * anciens une simple chaîne, et les deux formes circulent souvent dans la même
 * conversation. Tout ce qui n'est pas du texte est écarté sans bruit : une
 * image dans un message n'est pas une raison de refuser la conversation
 * entière.
 */
export function texteDuMessage(content: ContenuOpenAI): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .filter((part) => part != null && (part.type === undefined || part.type === "text"))
    .map((part) => part?.text ?? "")
    .join("")
    .trim();
}

/**
 * Un tour de conversation traduit.
 *
 * `tool` porte le résultat d'un outil exécuté par le client, et un tour
 * d'assistant sans texte mais avec des appels est le cas normal du deuxième
 * tour d'une boucle agentique.
 */
export type TourTraduit = {
  role: "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: AppelOutil[];
  tool_call_id?: string;
};

export type ConversationTraduite = {
  /** Les consignes, réunies ; `null` s'il n'y en a aucune. */
  instructions: string | null;
  input: TourTraduit[];
};

/**
 * Découpe une conversation OpenAI en ce que PinAI attend.
 *
 * Les messages `system` ne sont pas des tours de parole : ils deviennent les
 * `instructions`, qui se greffent sur l'identité de l'assistant au lieu de la
 * remplacer. `developer` est le nom récent du même rôle, et les deux se
 * rencontrent encore côte à côte.
 *
 * Un message vide est retiré plutôt que transmis : le schéma de la génération
 * refuse une chaîne vide, et un client qui ouvre sa conversation par un
 * `assistant` sans contenu ne mérite pas un 400.
 */
export function traduireMessages(messages: MessageOpenAI[]): ConversationTraduite {
  const consignes: string[] = [];
  const input: ConversationTraduite["input"] = [];

  for (const message of messages) {
    const texte = texteDuMessage(message.content);
    if (message.role === "system" || message.role === "developer") {
      if (texte) consignes.push(texte);
      continue;
    }
    if (message.role === "tool" || message.role === "function") {
      // Un résultat d'outil vide est un résultat : une commande qui n'écrit
      // rien réussit, et le taire laisserait le modèle relancer l'appel.
      input.push({ role: "tool", content: texte, ...(message.tool_call_id ? { tool_call_id: message.tool_call_id } : {}) });
      continue;
    }
    if (message.role === "user" || message.role === "assistant") {
      const appels = appelsDuMessage(message.tool_calls, (position) => `call_${position}`);
      if (!texte && appels.length === 0) continue;
      input.push({
        role: message.role,
        content: texte || (appels.length > 0 ? null : texte),
        ...(appels.length > 0 ? { tool_calls: appels } : {}),
      });
    }
  }

  return { instructions: consignes.length > 0 ? consignes.join("\n\n") : null, input };
}

/**
 * Le plafond de sortie, ramené dans les bornes de la génération.
 *
 * Un client qui demande 128 000 jetons ne cherche pas à dépasser une limite,
 * il recopie un réglage par défaut prévu pour un autre fournisseur. Le borner
 * sert mieux que de refuser la requête ; en dessous du plancher, c'est le
 * plancher qui s'applique, pour la même raison.
 */
export function plafondDeSortie(demande: number | null | undefined): number | undefined {
  if (demande == null || !Number.isFinite(demande)) return undefined;
  return Math.min(8_192, Math.max(64, Math.trunc(demande)));
}

/** Un identifiant de complétion au format attendu par les clients. */
export function identifiantDeCompletion(aleatoire: string): string {
  return `chatcmpl-${aleatoire.replaceAll("-", "")}`;
}

type Entete = { id: string; modele: string; cree: number };

/**
 * La réponse complète.
 *
 * `model` porte le **slug de l'assistant**, jamais le modèle du fournisseur :
 * c'est exactement ce que le client a demandé, et c'est la seule valeur qu'il
 * puisse renvoyer dans sa requête suivante.
 *
 * `usage` est volontairement absent. Les clients s'en passent, et le faire
 * figurer exposerait un décompte de jetons dans une réponse d'API — ce que
 * l'indirection assistant → modèle existe précisément pour éviter. La
 * consommation se lit dans la console, où elle est rattachée à un compte.
 */
export function completionOpenAI(entete: Entete, texte: string, finishReason = "stop", appels: readonly AppelOutil[] = []) {
  return {
    id: entete.id,
    object: "chat.completion",
    created: entete.cree,
    model: entete.modele,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          // `null` et non `""` : plusieurs clients traitent une chaîne vide
          // comme une réponse finale et n'exécutent alors aucun outil.
          content: texte || (appels.length > 0 ? null : texte),
          ...(appels.length > 0 ? { tool_calls: appels.map((appel) => ({ ...appel })) } : {}),
        },
        finish_reason: finishReason,
      },
    ],
  };
}

/**
 * Les appels, dans la forme d'un delta de flux.
 *
 * `index` est ce qui relie les fragments d'un même appel chez OpenAI : les
 * clients accumulent par index, et un appel envoyé entier en un seul morceau
 * reste donc parfaitement lisible pour eux.
 */
export function deltaAppels(appels: readonly AppelOutil[]) {
  return appels.map((appel, index) => ({ index, ...appel }));
}

/**
 * Un morceau de flux.
 *
 * Le premier porte le rôle et pas de texte, les suivants l'inverse, le dernier
 * ni l'un ni l'autre mais `finish_reason` : c'est la forme que les clients
 * attendent, et plusieurs refusent d'afficher quoi que ce soit si le rôle
 * n'est jamais annoncé.
 */
export function morceauOpenAI(
  entete: Entete,
  delta: { role?: "assistant"; content?: string; tool_calls?: ReturnType<typeof deltaAppels> },
  finale = false,
  finishReason = "stop",
) {
  return {
    id: entete.id,
    object: "chat.completion.chunk",
    created: entete.cree,
    model: entete.modele,
    choices: [{ index: 0, delta, finish_reason: finale ? finishReason : null }],
  };
}
