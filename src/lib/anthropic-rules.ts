/**
 * Traduction entre le contrat OpenAI que parle tout PinAI et l'API Messages
 * d'Anthropic.
 *
 * Le reste de l'application — prompts, mémoire, outils de PinBot, routes de
 * l'API développeur — fabrique des messages au format OpenAI. Plutôt que de
 * les réécrire, l'assistant Claude les traduit à la frontière, ici, et rend
 * en retour les mêmes appels d'outils, le même usage et les mêmes raisons
 * d'arrêt que les autres fournisseurs.
 *
 * Pur et sans `server-only` : un rôle mal recousu ou un coût faux se voit en
 * test, pas sur la facture.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, OutilDeclare, Usage } from "@/lib/llm";
import type { Effort } from "@/lib/effort";
import type { AppelOutil } from "@/lib/tool-calls-rules";

type BlocContenu = Anthropic.Beta.Messages.BetaContentBlockParam;
type MessageClaude = Anthropic.Beta.Messages.BetaMessageParam;
type OutilClaude = Anthropic.Beta.Messages.BetaTool;
type ChoixOutilClaude = Anthropic.Beta.Messages.BetaToolChoice;
type UsageClaude = Anthropic.Beta.Messages.BetaUsage;

/** Les seuls formats d'image que l'API accepte ; l'AVIF n'en fait pas partie. */
const TYPES_IMAGE_CLAUDE = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type TypeImageClaude = (typeof TYPES_IMAGE_CLAUDE)[number];

/**
 * Un historique tronqué peut commencer par une réponse de l'assistant, et
 * l'API refuse une conversation qui ne s'ouvre pas sur l'utilisateur.
 */
const OUVERTURE_HISTORIQUE = "[Début de l'historique conservé]";

function imageEnBloc(url: string): BlocContenu {
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(url.trim());
  if (m) {
    const type = m[1].toLowerCase();
    if (!(TYPES_IMAGE_CLAUDE as readonly string[]).includes(type)) {
      // Refuser toute la requête pour une photo AVIF priverait la personne de
      // sa réponse ; le modèle apprend seulement qu'une image n'a pas suivi.
      return { type: "text", text: "[Image jointe dans un format que ce modèle ne lit pas.]" };
    }
    return {
      type: "image",
      source: { type: "base64", media_type: type as TypeImageClaude, data: m[2] },
    };
  }
  return { type: "image", source: { type: "url", url } };
}

function blocsDuContenu(content: ChatMessage["content"]): BlocContenu[] {
  if (content == null) return [];
  if (typeof content === "string") {
    // L'API rejette un bloc de texte vide, là où OpenAI l'ignore.
    return content.trim() ? [{ type: "text", text: content }] : [];
  }
  return content.flatMap((part): BlocContenu[] => {
    if (part.type === "text") return part.text.trim() ? [{ type: "text", text: part.text }] : [];
    return [imageEnBloc(part.image_url.url)];
  });
}

function argumentsEnObjet(brut: string): Record<string, unknown> {
  try {
    const valeur: unknown = JSON.parse(brut || "{}");
    return valeur && typeof valeur === "object" && !Array.isArray(valeur)
      ? (valeur as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function texteDuResultat(content: ChatMessage["content"]): string {
  if (content == null) return "";
  if (typeof content === "string") return content;
  return content.map((part) => (part.type === "text" ? part.text : "[image]")).join("\n");
}

/**
 * Les messages OpenAI devenus conversation Claude.
 *
 * Les messages `system` montent tous dans le champ `system` : l'API n'accepte
 * pas ce rôle au milieu de l'historique sur tous ses modèles. Les résultats
 * d'outils deviennent des blocs `tool_result` d'un tour utilisateur, et des
 * tours consécutifs du même rôle sont fusionnés — tous les résultats d'une
 * salve d'appels doivent arriver dans un seul message.
 */
export function conversationPourClaude(messages: readonly ChatMessage[]): {
  system: string | undefined;
  messages: MessageClaude[];
} {
  const consignes: string[] = [];
  const sortie: { role: "user" | "assistant"; content: BlocContenu[] }[] = [];

  const ajouter = (role: "user" | "assistant", blocs: BlocContenu[]) => {
    if (blocs.length === 0) return;
    const dernier = sortie.at(-1);
    if (dernier?.role === role) dernier.content.push(...blocs);
    else sortie.push({ role, content: blocs });
  };

  for (const message of messages) {
    if (message.role === "system") {
      const texte = texteDuResultat(message.content).trim();
      if (texte) consignes.push(texte);
      continue;
    }
    if (message.role === "tool") {
      ajouter("user", [{
        type: "tool_result",
        tool_use_id: message.tool_call_id ?? "",
        content: texteDuResultat(message.content) || "(vide)",
      }]);
      continue;
    }
    if (message.role === "assistant") {
      const appels: BlocContenu[] = (message.tool_calls ?? []).map((appel) => ({
        type: "tool_use",
        id: appel.id,
        name: appel.function.name,
        input: argumentsEnObjet(appel.function.arguments),
      }));
      ajouter("assistant", [...blocsDuContenu(message.content), ...appels]);
      continue;
    }
    ajouter("user", blocsDuContenu(message.content));
  }

  if (sortie[0]?.role === "assistant") {
    sortie.unshift({ role: "user", content: [{ type: "text", text: OUVERTURE_HISTORIQUE }] });
  }

  return {
    system: consignes.length ? consignes.join("\n\n") : undefined,
    messages: sortie,
  };
}

/** Les outils déclarés par le client, dans la forme de l'API Messages. */
export function outilsPourClaude(outils: readonly OutilDeclare[] | undefined): OutilClaude[] {
  return (outils ?? []).map((outil) => {
    const schema = outil.function.parameters;
    return {
      name: outil.function.name,
      ...(outil.function.description ? { description: outil.function.description } : {}),
      input_schema: schema && typeof schema === "object"
        ? (schema as OutilClaude["input_schema"])
        : { type: "object", properties: {} },
    };
  });
}

/**
 * Le `tool_choice` OpenAI, sans jamais forcer un outil.
 *
 * `required` ou un outil nommé se traduiraient par `any` ou `tool`, que les
 * modèles Claude récents refusent d'un 400. Mieux vaut laisser le modèle
 * choisir — il appelle l'outil quand la demande l'exige — qu'échouer à coup
 * sûr. `none` reste respecté.
 */
export function choixOutilPourClaude(
  choix: unknown,
  parallele: boolean | undefined,
): ChoixOutilClaude | undefined {
  if (choix === "none") return { type: "none" };
  if (choix == null && parallele !== false) return undefined;
  return { type: "auto", ...(parallele === false ? { disable_parallel_tool_use: true } : {}) };
}

/** Les raisons d'arrêt d'Anthropic, dans le vocabulaire que les clients lisent. */
export function raisonDArret(stop: string | null | undefined): string | null {
  switch (stop) {
    case "end_turn":
    case "stop_sequence":
    case "pause_turn":
      return "stop";
    case "max_tokens":
    case "model_context_window_exceeded":
      return "length";
    case "tool_use":
      return "tool_calls";
    case "refusal":
      return "content_filter";
    default:
      return stop ?? null;
  }
}

/**
 * L'effort PinAI dans l'échelle d'Anthropic, qui n'a pas de « minimal ».
 * `auto` ne transmet rien : certains modèles anciens refusent le paramètre.
 */
export function effortPourClaude(
  effort: Exclude<Effort, "auto"> | null,
): "low" | "medium" | "high" | null {
  if (!effort) return null;
  return effort === "minimal" ? "low" : effort;
}

/**
 * Modèles qui acceptent le repli côté serveur (`fallbacks: "default"`) : un
 * refus des classifieurs de sécurité y est rejoué sur un autre modèle dans le
 * même appel, au lieu de laisser la personne devant une réponse vide.
 */
const MODELES_AVEC_REPLI = new Set([
  "claude-fable-5-1",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
]);

export function accepteRepli(modele: string): boolean {
  return MODELES_AVEC_REPLI.has(modele.trim());
}

/**
 * Tarif public d'Anthropic, en dollars par million de jetons — soit, sans
 * conversion, en micro-dollars par jeton. Écriture du cache : 1,25 fois
 * l'entrée ; lecture : le tarif publié quand il s'écarte du dixième habituel.
 */
type Tarif = { entree: number; sortie: number; lectureCache?: number };

const TARIFS: Record<string, Tarif> = {
  "claude-fable-5-1": { entree: 10, sortie: 50, lectureCache: 0.25 },
  "claude-fable-5": { entree: 10, sortie: 50 },
  "claude-opus-5-5": { entree: 4, sortie: 20, lectureCache: 0.2 },
  "claude-opus-5": { entree: 5, sortie: 25 },
  "claude-opus-4-8": { entree: 5, sortie: 25 },
  "claude-opus-4-7": { entree: 5, sortie: 25 },
  "claude-opus-4-6": { entree: 5, sortie: 25 },
  "claude-sonnet-5-5": { entree: 2, sortie: 10, lectureCache: 0.2 },
  "claude-sonnet-5": { entree: 2, sortie: 10 },
  "claude-sonnet-4-6": { entree: 3, sortie: 15 },
  "claude-haiku-5-5": { entree: 0.1, sortie: 0.5 },
  "claude-haiku-4-5": { entree: 1, sortie: 5 },
};

/** Ce que la console propose à la création d'un assistant Claude. */
export const MODELES_CLAUDE = Object.keys(TARIFS);

/** Au-delà de cent mille jetons d'entrée, Haiku 5.5 change de tarif. */
const HAIKU_55_LONG: Tarif = { entree: 0.5, sortie: 2.5 };

type Tentative = {
  model?: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

function coutTentative(modele: string, t: Tentative): number | null {
  const ecriture = t.cache_creation_input_tokens ?? 0;
  const lecture = t.cache_read_input_tokens ?? 0;
  const entreeTotale = t.input_tokens + ecriture + lecture;
  const base = TARIFS[modele];
  if (!base) return null;
  const tarif = modele === "claude-haiku-5-5" && entreeTotale > 100_000 ? HAIKU_55_LONG : base;
  return (
    t.input_tokens * tarif.entree +
    ecriture * tarif.entree * 1.25 +
    lecture * (tarif.lectureCache ?? tarif.entree * 0.1) +
    t.output_tokens * tarif.sortie
  );
}

/**
 * Ce qu'un appel a coûté, en micro-dollars, ou null pour un modèle absent du
 * barème — le quota retombe alors sur le coût modélisé, et le dit.
 *
 * Quand un repli a servi la réponse, `iterations` détaille chaque tentative
 * avec son propre modèle : c'est la seule somme juste, l'usage de premier
 * niveau ne couvrant que la dernière.
 */
export function coutMicrosClaude(modele: string, usage: UsageClaude): number | null {
  const tentatives: Tentative[] = usage.iterations?.length ? usage.iterations : [usage];
  let total = 0;
  for (const tentative of tentatives) {
    const cout = coutTentative(tentative.model?.trim() || modele.trim(), tentative);
    if (cout == null) return null;
    total += cout;
  }
  return Math.round(total);
}

/** L'usage Anthropic dans la forme commune, cache compris dans l'entrée. */
export function usageDepuisClaude(modele: string, usage: UsageClaude): Usage {
  const promptTokens =
    usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const completionTokens = usage.output_tokens;
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimated: false,
    coutMicros: coutMicrosClaude(modele, usage),
  };
}

/** Les blocs `tool_use` d'une réponse, rendus comme des appels OpenAI. */
export function appelsDepuisClaude(
  contenu: readonly Anthropic.Beta.Messages.BetaContentBlock[],
): AppelOutil[] {
  return contenu.flatMap((bloc) =>
    bloc.type === "tool_use"
      ? [{ id: bloc.id, type: "function" as const, function: { name: bloc.name, arguments: JSON.stringify(bloc.input ?? {}) } }]
      : [],
  );
}

/** Le texte visible d'une réponse ; raisonnement et marqueurs de repli exclus. */
export function texteDepuisClaude(
  contenu: readonly Anthropic.Beta.Messages.BetaContentBlock[],
): string {
  return contenu.flatMap((bloc) => (bloc.type === "text" ? [bloc.text] : [])).join("");
}
