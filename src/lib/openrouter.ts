import "server-only";

import { appUrl } from "@/lib/app-url";
import { effortDemande, type Effort } from "@/lib/effort";
import { texteEnv } from "@/lib/env";

/**
 * Client OpenRouter. Tous les appels partent du serveur : la clé n'est jamais
 * exposée au navigateur.
 */

/** Surchargeable pour passer par un proxy, ou pour les tests. */
const BASE_URL = texteEnv("OPENROUTER_BASE_URL") ?? "https://openrouter.ai/api/v1";
const ENDPOINT = `${BASE_URL.replace(/\/$/, "")}/chat/completions`;

/**
 * Modèle par défaut : Z.ai GLM 5.3 Flash, qui accepte le texte et les images.
 * Surchargeable par variable d'environnement sans toucher au code.
 */
export const DEFAULT_MODEL = texteEnv("OPENROUTER_MODEL") ?? "z-ai/glm-5.3-flash";

/**
 * Modèle des tâches internes : consolidation de la mémoire, import depuis un
 * autre assistant. Le titrage et l'extraction, eux, passent par des balises
 * dans la réponse du chat et n'appellent rien de plus.
 *
 * L'installation écrit cette variable vide quand on ne l'a pas renseignée.
 * Vide vaut absente, et le modèle de conversation prend le relais — sans quoi
 * c'est une chaîne vide qui partait chez le fournisseur.
 */
export const UTILITY_MODEL = texteEnv("OPENROUTER_UTILITY_MODEL") ?? DEFAULT_MODEL;

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
};

export type ChatOptions = {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /**
   * Fournisseur imposé, tel qu'OpenRouter le nomme : « Groq », « Together »,
   * « DeepInfra »… Laissé vide, OpenRouter choisit lui-même, ce qui est en
   * général le bon réflexe : il bascule tout seul quand l'un tombe.
   */
  provider?: string | null;
  /**
   * Effort de réflexion demandé. « auto », vide ou inconnu : on ne transmet
   * rien, et le fournisseur garde son propre réglage.
   */
  effort?: Effort | string | null;
  signal?: AbortSignal;
};

function apiKey(): string {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new Error(
      "OPENROUTER_API_KEY n'est pas défini. Copiez .env.example vers .env et renseignez votre clé OpenRouter.",
    );
  }
  return key;
}

function headers() {
  const h: Record<string, string> = {
    Authorization: `Bearer ${apiKey()}`,
    "Content-Type": "application/json",
  };
  // Facultatif : identifie l'app dans les classements OpenRouter.
  h["HTTP-Referer"] = appUrl();
  h["X-Title"] = "PinAI";
  return h;
}

function body(opts: ChatOptions, stream: boolean) {
  const effort = effortDemande(opts.effort);
  return JSON.stringify({
    // Jamais de modèle vide dans la requête : le fournisseur répond « No
    // models provided » et l'appelant n'a plus qu'une erreur 400 à interpréter.
    model: opts.model?.trim() || DEFAULT_MODEL,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens,
    stream,
    // Demande à OpenRouter de joindre le décompte de tokens, y compris en
    // streaming (dernier événement avant [DONE]).
    usage: { include: true },
    // La réflexion ne se coupe pas : GLM 5.3 Flash la rend obligatoire et
    // répond 400 « Reasoning is mandatory for this endpoint and cannot be
    // disabled » dès qu'on essaie de la refuser. Elle se dose, en revanche —
    // et comme son brouillon consomme le budget de `max_tokens` sans jamais
    // atteindre l'utilisateur, le doser est le seul levier qui reste sur ce
    // que coûte une réponse. Sans consigne, on n'envoie pas le champ du tout :
    // le fournisseur applique le sien, comme avant ce réglage.
    ...(effort ? { reasoning: { effort } } : {}),

    // Un fournisseur imposé l'est vraiment : sans `allow_fallbacks: false`,
    // OpenRouter irait ailleurs dès que celui-ci refuse, et la contrainte ne
    // voudrait plus rien dire. Une erreur est préférable à un basculement
    // silencieux vers un fournisseur qu'on n'a pas choisi.
    ...(opts.provider
      ? { provider: { only: [opts.provider], allow_fallbacks: false } }
      : {}),
  });
}

export type Usage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** true quand le fournisseur n'a rien renvoyé et qu'on a estimé. */
  estimated: boolean;
};

/**
 * Estimation de repli, environ quatre caractères par token. Grossière, mais
 * suffisante pour qu'un quota reste appliqué si le fournisseur ne compte pas.
 */
export function estimateTokens(text: string) {
  return Math.max(1, Math.ceil(text.length / 4));
}

function textOf(messages: ChatMessage[]) {
  return messages
    .map((m) =>
      typeof m.content === "string"
        ? m.content
        : m.content
            .map((p) => (p.type === "text" ? p.text : "[image]"))
            .join(" "),
    )
    .join("\n");
}

function readUsage(raw: unknown): Usage | null {
  const u = (
    raw as {
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    }
  )?.usage;
  if (!u) return null;

  const prompt = u.prompt_tokens ?? 0;
  const completion = u.completion_tokens ?? 0;
  return {
    promptTokens: prompt,
    completionTokens: completion,
    totalTokens: u.total_tokens ?? prompt + completion,
    estimated: false,
  };
}

/**
 * Erreur venue du fournisseur.
 *
 * Elle garde le détail brut pour le journal du serveur, et le statut pour que
 * l'appelant sache quoi dire à l'utilisateur. Son message ne doit jamais être
 * montré tel quel : il nomme le fournisseur, parfois le modèle, et cite des
 * détails de facturation qui ne regardent pas celui qui pose une question.
 */
export class ErreurModele extends Error {
  readonly statut: number;
  readonly detail: string;

  constructor(statut: number, statusText: string, detail: string) {
    super(
      `Le fournisseur a répondu ${statut} ${statusText} — ${detail.slice(0, 500)}`,
    );
    this.name = "ErreurModele";
    this.statut = statut;
    this.detail = detail;
  }
}

async function assertOk(res: Response) {
  if (res.ok) return;
  const detail = await res.text().catch(() => "");
  throw new ErreurModele(res.status, res.statusText, detail);
}

/**
 * Ce qu'on dit à l'utilisateur quand le modèle refuse.
 *
 * Une phrase par situation, sans jamais nommer le fournisseur ni le modèle :
 * PinAI se présente comme un service entier, pas comme un intermédiaire. Le
 * détail réel part dans le journal du serveur, où il sert à quelque chose.
 */
export function messagePourUtilisateur(erreur: unknown): string {
  if (!(erreur instanceof ErreurModele)) {
    return "PinAI n'a pas pu répondre. Réessayez dans un instant.";
  }

  const bas = erreur.detail.toLowerCase();

  if (erreur.statut === 429 || bas.includes("rate limit")) {
    return "Trop de demandes en ce moment. Attendez quelques secondes et renvoyez votre message.";
  }
  if (
    erreur.statut === 402 ||
    bas.includes("credit") ||
    bas.includes("quota")
  ) {
    return "PinAI est momentanément indisponible. L'équipe est prévenue, réessayez plus tard.";
  }
  if (bas.includes("context") && bas.includes("length")) {
    return "Cette conversation est devenue trop longue. Ouvrez-en une nouvelle pour continuer.";
  }
  if (erreur.statut === 400 || erreur.statut === 422) {
    return "PinAI n'a pas pu traiter cette demande. Reformulez, ou retirez la pièce jointe.";
  }
  if (erreur.statut === 401 || erreur.statut === 403) {
    return "PinAI est momentanément indisponible. L'équipe est prévenue.";
  }
  if (erreur.statut >= 500 || erreur.statut === 408) {
    return "Le service ne répond pas en ce moment. Réessayez dans une minute.";
  }
  return "PinAI n'a pas pu répondre. Réessayez dans un instant.";
}

/**
 * Appel simple, réponse complète. Utilisé pour les tâches internes.
 *
 * `finish` est la raison d'arrêt rendue par le fournisseur : « stop » quand le
 * modèle a fini sa phrase, « length » quand il a heurté `maxTokens`. La
 * distinction n'est pas cosmétique — une réponse coupée à « length » est du
 * JSON tronqué, illisible, et sans cette information l'appelant ne peut que
 * conclure que le modèle n'a rien trouvé à dire.
 */
export async function complete(
  opts: ChatOptions,
): Promise<{ text: string; usage: Usage; finish: string | null }> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: body(opts, false),
    signal: opts.signal,
  });
  await assertOk(res);
  const json = await res.json();
  const text: string = json?.choices?.[0]?.message?.content ?? "";
  const finish: string | null = json?.choices?.[0]?.finish_reason ?? null;

  const usage = readUsage(json) ?? {
    promptTokens: estimateTokens(textOf(opts.messages)),
    completionTokens: estimateTokens(text),
    totalTokens: estimateTokens(textOf(opts.messages)) + estimateTokens(text),
    estimated: true,
  };

  return { text, usage, finish };
}

export type StreamChunk =
  | { type: "text"; value: string }
  | { type: "reasoning"; value: string }
  | { type: "usage"; usage: Usage };

/**
 * Appel streamé. Rend les fragments au fur et à mesure, en séparant le
 * raisonnement du texte de la réponse.
 */
export async function* streamChat(
  opts: ChatOptions,
): AsyncGenerator<StreamChunk> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: body(opts, true),
    signal: opts.signal,
  });
  await assertOk(res);
  if (!res.body) throw new Error("OpenRouter n'a renvoyé aucun flux.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let usage: Usage | null = null;
  let produced = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // Le flux est du SSE : des lignes « data: … » séparées par des sauts de
      // ligne, plus des commentaires « : … » envoyés pour tenir la connexion.
      let cut: number;
      while ((cut = buffer.indexOf("\n")) !== -1) {
        const rawLine = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);

        if (!rawLine || rawLine.startsWith(":")) continue;
        if (!rawLine.startsWith("data:")) continue;

        const payload = rawLine.slice(5).trim();
        if (payload === "[DONE]") {
          buffer = "";
          break;
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(payload);
        } catch {
          continue; // fragment incomplet, on attend la suite
        }

        // OpenRouter place le décompte dans un événement dédié, juste avant
        // [DONE], dont le tableau `choices` est vide.
        usage = readUsage(parsed) ?? usage;

        const delta = (
          parsed as {
            choices?: { delta?: { content?: string; reasoning?: string } }[];
          }
        )?.choices?.[0]?.delta;

        if (delta?.reasoning) {
          produced += delta.reasoning;
          yield { type: "reasoning", value: delta.reasoning };
        }
        if (delta?.content) {
          produced += delta.content;
          yield { type: "text", value: delta.content };
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  yield {
    type: "usage",
    usage: usage ?? {
      promptTokens: estimateTokens(textOf(opts.messages)),
      completionTokens: estimateTokens(produced),
      totalTokens:
        estimateTokens(textOf(opts.messages)) + estimateTokens(produced),
      estimated: true,
    },
  };
}

/**
 * Extrait un objet JSON d'une réponse de modèle, même si elle est entourée de
 * texte ou d'un bloc de code.
 */
export function parseJsonObject<T>(raw: string): T | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
