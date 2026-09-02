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
  /**
   * Fournisseur imposé, tel qu'OpenRouter le nomme : « Groq », « Together »,
   * « DeepInfra »… Laissé vide, OpenRouter choisit lui-même, ce qui est en
   * général le bon réflexe : il bascule tout seul quand l'un tombe.
   */
  provider?: string | null;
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
    // Demande à OpenRouter de joindre le décompte de tokens, y compris en
    // streaming (dernier événement avant [DONE]).
    usage: { include: true },
    // Aucun champ « reasoning » : GLM 5.3 Flash le rend obligatoire et répond
    // 400 « Reasoning is mandatory for this endpoint and cannot be disabled »
    // dès qu'on essaie de le refuser. Le modèle réfléchit donc toujours, et sa
    // réflexion consomme le budget de `max_tokens` : les tâches internes
    // doivent le prévoir. Ce brouillon est écarté à la lecture du flux et
    // n'atteint jamais l'utilisateur.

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
            .join(" ")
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
export async function complete(
  opts: ChatOptions
): Promise<{ text: string; usage: Usage }> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: body(opts, false),
    signal: opts.signal,
  });
  await assertOk(res);
  const json = await res.json();
  const text: string = json?.choices?.[0]?.message?.content ?? "";

  const usage = readUsage(json) ?? {
    promptTokens: estimateTokens(textOf(opts.messages)),
    completionTokens: estimateTokens(text),
    totalTokens:
      estimateTokens(textOf(opts.messages)) + estimateTokens(text),
    estimated: true,
  };

  return { text, usage };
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
