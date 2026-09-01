import "server-only";

/**
 * Client OpenRouter. Tous les appels partent du serveur : la clé n'est jamais
 * exposée au navigateur.
 */

/** Surchargeable pour passer par un proxy, ou pour les tests. */
const BASE_URL =
  process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
const ENDPOINT = `${BASE_URL.replace(/\/$/, "")}/chat/completions`;

/**
 * Modèle par défaut : Z.ai GLM 5.3 Flash, qui accepte le texte et les images.
 * Surchargeable par variable d'environnement sans toucher au code.
 */
export const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "z-ai/glm-5.3-flash";

/** Modèle utilisé pour les tâches internes (extraction de mémoire, titrage). */
export const UTILITY_MODEL =
  process.env.OPENROUTER_UTILITY_MODEL ?? DEFAULT_MODEL;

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
  /** Demande au modèle d'exposer son raisonnement (réflexion approfondie). */
  reasoning?: boolean;
  signal?: AbortSignal;
};

function apiKey(): string {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new Error(
      "OPENROUTER_API_KEY n'est pas défini. Copiez .env.example vers .env et renseignez votre clé OpenRouter."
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
  if (process.env.NEXT_PUBLIC_APP_URL) {
    h["HTTP-Referer"] = process.env.NEXT_PUBLIC_APP_URL;
  }
  h["X-Title"] = "PinAI";
  return h;
}

function body(opts: ChatOptions, stream: boolean) {
  return JSON.stringify({
    model: opts.model ?? DEFAULT_MODEL,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens,
    stream,
    ...(opts.reasoning ? { reasoning: { enabled: true } } : {}),
  });
}

async function assertOk(res: Response) {
  if (res.ok) return;
  const detail = await res.text().catch(() => "");
  throw new Error(
    `OpenRouter a répondu ${res.status} ${res.statusText}${
      detail ? ` — ${detail.slice(0, 500)}` : ""
    }`
  );
}

/** Appel simple, réponse complète. Utilisé pour les tâches internes. */
export async function complete(opts: ChatOptions): Promise<string> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: body(opts, false),
    signal: opts.signal,
  });
  await assertOk(res);
  const json = await res.json();
  return json?.choices?.[0]?.message?.content ?? "";
}

export type StreamChunk =
  | { type: "text"; value: string }
  | { type: "reasoning"; value: string };

/**
 * Appel streamé. Rend les fragments au fur et à mesure, en séparant le
 * raisonnement du texte de la réponse.
 */
export async function* streamChat(
  opts: ChatOptions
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
        if (payload === "[DONE]") return;

        let parsed: unknown;
        try {
          parsed = JSON.parse(payload);
        } catch {
          continue; // fragment incomplet, on attend la suite
        }

        const delta = (
          parsed as {
            choices?: { delta?: { content?: string; reasoning?: string } }[];
          }
        )?.choices?.[0]?.delta;

        if (delta?.reasoning) {
          yield { type: "reasoning", value: delta.reasoning };
        }
        if (delta?.content) {
          yield { type: "text", value: delta.content };
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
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
