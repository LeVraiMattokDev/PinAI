import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import {
  accepteRepli,
  appelsDepuisClaude,
  choixOutilPourClaude,
  conversationPourClaude,
  effortPourClaude,
  outilsPourClaude,
  raisonDArret,
  texteDepuisClaude,
  usageDepuisClaude,
} from "@/lib/anthropic-rules";
import { appUrl } from "@/lib/app-url";
import { microsDepuisDollars } from "@/lib/budget-rules";
import { preferencesFournisseur } from "@/lib/openrouter-rules";
import { nettoyerTranscription } from "@/lib/dictee-rules";
import { effortDemande, type Effort } from "@/lib/effort";
import { nombreEnv, texteEnv } from "@/lib/env";
import type { Langue } from "@/lib/langue-rules";
import { T_ERREURS_MODELE } from "@/lib/textes/api-chat";
import {
  appelsAssembles,
  appelsDuMessage,
  fusionnerFragments,
  type AppelOutil,
  type AppelPartiel,
  type FragmentAppelOutil,
} from "@/lib/tool-calls-rules";

/** Couche de transport : Piney garde prompts, mémoire et balises au-dessus. */
export type LlmProvider = "openrouter" | "salad" | "runpod" | "anthropic";

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  /** `null` pour un tour d'assistant qui n'a fait qu'appeler des outils. */
  content: string | ContentPart[] | null;
  /** Les appels décidés par le modèle, renvoyés tels quels au tour suivant. */
  tool_calls?: AppelOutil[];
  /** L'appel auquel un message `tool` apporte son résultat. */
  tool_call_id?: string;
};

/** Ce qu'un client déclare comme outil ; la forme est celle d'OpenAI. */
export type OutilDeclare = {
  type: "function";
  function: { name: string; description?: string; parameters?: unknown };
};

export type ChatOptions = {
  /** Provider LLM choisi par l'assistant ; absent = réglage global historique. */
  llmProvider?: LlmProvider;
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Recherche Web OpenRouter activée explicitement par l'utilisateur. */
  webSearch?: boolean;
  /** Fournisseur imposé chez OpenRouter (Groq, Together…). */
  provider?: string | null;
  /** Outils déclarés par le client, qui les exécute lui-même. */
  tools?: OutilDeclare[];
  /** `auto`, `none`, `required`, ou un outil nommé. Transmis tel quel. */
  toolChoice?: unknown;
  /** `false` quand le client ne sait traiter qu'un appel à la fois. */
  parallelToolCalls?: boolean;
  effort?: Effort | string | null;
  signal?: AbortSignal;
  /**
   * Décompte de la génération, appelé une seule fois et quoi qu'il arrive —
   * y compris quand le client abandonne le flux. Le dernier `chunk` d'usage
   * n'arrive, lui, que sur une génération menée à son terme.
   */
  onUsage?: (usage: Usage) => void;
};

export type Usage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** true quand le fournisseur n'a rien renvoyé et qu'on a estimé. */
  estimated: boolean;
  /**
   * Ce que l'appel a coûté d'après le fournisseur, en micro-dollars, ou null
   * s'il ne le dit pas. OpenRouter le renvoie parce que `requestBody` demande
   * `usage: { include: true }` ; un GPU loué à l'heure, lui, n'a pas de prix
   * par appel. C'est ce montant qui décide du quota, le repli étant modélisé.
   */
  coutMicros: number | null;
};

export type GeneratedImage = {
  dataUrl: string;
  model: string;
  usage: Usage;
};

export type StreamChunk =
  | { type: "text"; value: string }
  | { type: "reasoning"; value: string }
  /** Les appels recollés, émis une fois le flux terminé. */
  | { type: "tool_calls"; value: AppelOutil[] }
  | { type: "usage"; usage: Usage; finish?: string };

type ProviderConfig = {
  id: LlmProvider;
  endpoint: string;
  model: string;
  utilityModel: string;
  /** Omission volontaire : OpenRouter garde son comportement historique. */
  timeoutMs?: number;
  /** Budget de sortie prudent pour un Gateway self-hosted. */
  defaultMaxTokens?: number;
  headers: () => Record<string, string>;
};

function providerFrom(value = texteEnv("LLM_PROVIDER")): LlmProvider {
  if (!value || value.toLowerCase() === "openrouter") return "openrouter";
  if (value.toLowerCase() === "salad") return "salad";
  if (value.toLowerCase() === "runpod") return "runpod";
  if (value.toLowerCase() === "anthropic") return "anthropic";
  throw new Error(`LLM_PROVIDER doit être "openrouter", "salad", "runpod" ou "anthropic", pas "${value}".`);
}

/** Valeur persistée d'un assistant ; OpenRouter garde le défaut historique. */
export function normalizeLlmProvider(value: string | null | undefined): LlmProvider {
  const normalized = value?.trim().toLowerCase();
  return normalized === "salad" || normalized === "runpod" || normalized === "anthropic"
    ? normalized
    : "openrouter";
}

/** Fournisseur configuré à l'exécution. OpenRouter reste le défaut historique. */
export function llmProvider(): LlmProvider {
  return providerFrom();
}

function requireEnv(name: string, help: string) {
  const value = texteEnv(name);
  if (!value) throw new Error(`${name} n'est pas défini. ${help}`);
  return value;
}

function openRouterConfig(): ProviderConfig {
  const baseUrl = texteEnv("OPENROUTER_BASE_URL") ?? "https://openrouter.ai/api/v1";
  const model = texteEnv("OPENROUTER_MODEL") ?? "z-ai/glm-5.3-flash";
  return {
    id: "openrouter",
    endpoint: `${baseUrl.replace(/\/$/, "")}/chat/completions`,
    model,
    utilityModel: texteEnv("OPENROUTER_UTILITY_MODEL") ?? model,
    headers: () => ({
      Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY", "Copiez .env.example vers .env et renseignez votre clé OpenRouter.")}`,
      "Content-Type": "application/json",
      "HTTP-Referer": appUrl(),
      "X-Title": "PinAI",
    }),
  };
}

function saladConfig(): ProviderConfig {
  const gateway = requireEnv(
    "SALAD_BASE_URL",
    "Renseignez l'Access Domain de votre Container Gateway SaladCloud.",
  ).replace(/\/+$/, "");
  // SALAD_BASE_URL désigne normalement la racine du Gateway. Accepter aussi
  // une URL déjà terminée par /v1 évite un double segment lors d'un proxy.
  const apiBase = gateway.endsWith("/v1") ? gateway : `${gateway}/v1`;
  const model = requireEnv(
    "SALAD_MODEL",
    "Renseignez l'identifiant de modèle attendu par votre serveur vLLM SaladCloud.",
  );
  // Le Gateway peut attendre le démarrage d'une replica. On laisse deux
  // minutes pour l'ouverture du flux, sans transformer ce délai en boucle de
  // retries qui amplifierait une indisponibilité côté Salad.
  const timeoutMs = Math.max(30_000, nombreEnv("SALAD_TIMEOUT_MS", 120_000));
  const defaultMaxTokens = Math.max(
    128,
    nombreEnv("SALAD_MAX_TOKENS", 1_024),
  );
  return {
    id: "salad",
    endpoint: `${apiBase}/chat/completions`,
    model,
    // Une passerelle Salad pointe vers un modèle/serveur vLLM : les tâches
    // internes restent sur ce même modèle, sans simuler un catalogue local.
    utilityModel: model,
    timeoutMs,
    defaultMaxTokens,
    headers: () => ({
      "Salad-Api-Key": requireEnv(
        "SALAD_API_KEY",
        "Copiez .env.example vers .env et renseignez votre clé SaladCloud.",
      ),
      "Content-Type": "application/json",
    }),
  };
}

function runPodConfig(): ProviderConfig {
  // Serverless vLLM expose directement le contrat OpenAI. Un Pod peut aussi
  // fournir ce contrat via son propre serveur/proxy et sa propre clé Bearer.
  const customBase = texteEnv("RUNPOD_BASE_URL");
  const base = customBase ?? `https://api.runpod.ai/v2/${encodeURIComponent(requireEnv(
    "RUNPOD_ENDPOINT_ID",
    "Renseignez l'endpoint Serverless vLLM, ou RUNPOD_BASE_URL pour un Pod compatible OpenAI.",
  ))}/openai/v1`;
  const normalizedBase = base.replace(/\/+$/, "");
  const apiBase = normalizedBase.endsWith("/v1") ? normalizedBase : `${normalizedBase}/v1`;
  const model = requireEnv(
    "RUNPOD_MODEL",
    "Renseignez le nom de modèle servi par votre endpoint RunPod.",
  );
  return {
    id: "runpod",
    endpoint: `${apiBase}/chat/completions`,
    model,
    utilityModel: model,
    timeoutMs: Math.max(30_000, nombreEnv("RUNPOD_TIMEOUT_MS", 120_000)),
    defaultMaxTokens: Math.max(128, Math.floor(nombreEnv("RUNPOD_MAX_TOKENS", 1_024))),
    headers: () => ({
      Authorization: `Bearer ${requireEnv(
        "RUNPOD_API_KEY",
        "Renseignez votre clé RunPod, ou la clé Bearer du serveur pour un Pod personnalisé.",
      )}`,
      "Content-Type": "application/json",
    }),
  };
}

function anthropicConfig(): ProviderConfig {
  const model = texteEnv("ANTHROPIC_MODEL") ?? "claude-opus-5-5";
  return {
    id: "anthropic",
    // Le SDK officiel porte l'URL et l'en-tête lui-même : ces deux champs ne
    // servent qu'à garder une configuration de la même forme que les autres.
    endpoint: `${(texteEnv("ANTHROPIC_BASE_URL") ?? "https://api.anthropic.com").replace(/\/+$/, "")}/v1/messages`,
    model,
    utilityModel: texteEnv("ANTHROPIC_UTILITY_MODEL") ?? model,
    // L'API exige `max_tokens` à chaque appel. Le raisonnement adaptatif s'y
    // décompte aussi : un budget serré couperait la réponse après le brouillon.
    defaultMaxTokens: Math.max(1_024, Math.floor(nombreEnv("ANTHROPIC_MAX_TOKENS", 16_000))),
    headers: () => ({ "x-api-key": cleAnthropic(), "Content-Type": "application/json" }),
  };
}

function cleAnthropic() {
  return requireEnv("ANTHROPIC_API_KEY", "Renseignez votre clé de l'API Anthropic (console.anthropic.com).");
}

function config(provider = llmProvider()): ProviderConfig {
  if (provider === "salad") return saladConfig();
  if (provider === "runpod") return runPodConfig();
  if (provider === "anthropic") return anthropicConfig();
  return openRouterConfig();
}

/** Modèle effectivement envoyé et enregistré dans le quota. */
export function effectiveModel(
  requested?: string,
  utility = false,
  provider = llmProvider(),
) {
  const current = config(provider);
  // Salad sert un vLLM précis derrière le Gateway. SALAD_MODEL est le nom
  // OpenAI-compatible qu'il attend, sans faux catalogue multi-modèle.
  // La mémoire d'un assistant RunPod ou Claude reste chez son fournisseur : ne
  // lui envoyer aucun identifiant de modèle utilitaire hérité du document
  // OpenRouter, qu'il refuserait d'un 404.
  return current.id === "salad" || ((current.id === "runpod" || current.id === "anthropic") && utility)
    ? utility ? current.utilityModel : current.model
    : requested?.trim() || (utility ? current.utilityModel : current.model);
}

/** Compatibilité avec le document de réglages existant. */
export const DEFAULT_MODEL = effectiveModel();
export const UTILITY_MODEL = effectiveModel(undefined, true);
export function modelForProvider(
  value: string | undefined,
  utility = false,
  provider = llmProvider(),
) {
  return effectiveModel(value, utility, provider);
}

/** Budget de sortie par défaut du provider, sans modifier OpenRouter. */
export function defaultMaxTokensForProvider(provider = llmProvider()) {
  return config(provider).defaultMaxTokens;
}

/** Génération d'image dédiée OpenRouter, distincte du chat textuel. */
export async function generateImage(prompt: string, references: string[] = []): Promise<GeneratedImage> {
  const baseUrl = texteEnv("OPENROUTER_BASE_URL") ?? "https://openrouter.ai/api/v1";
  const model = requireEnv(
    "OPENROUTER_IMAGE_MODEL",
    "Renseignez un modèle image OpenRouter dans OPENROUTER_IMAGE_MODEL.",
  );
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/images`, {
    method: "POST",
    headers: openRouterConfig().headers(),
    // `model` et `prompt` sont les seuls paramètres universels de l'API
    // Images. Les autres (y compris `output_format`) varient selon le modèle
    // et peuvent provoquer un 400 sur un endpoint pourtant parfaitement
    // capable de générer une image.
    body: JSON.stringify({
      model,
      prompt,
      ...(references.length
        ? { input_references: references.map((url) => ({ type: "image_url", image_url: { url } })) }
        : {}),
    }),
  });
  // Tous les modèles d'image n'acceptent pas de références : plutôt que de
  // priver la personne de son image, on la refait sans elles.
  if (res.status === 400 && references.length) return generateImage(prompt);
  await assertOk(res);
  const json = await res.json();
  const image = json?.data?.[0] as
    | { b64_json?: string; media_type?: string }
    | undefined;
  if (!image?.b64_json) {
    throw new ErreurModele(502, "Réponse invalide", "OpenRouter n'a renvoyé aucune image.");
  }
  return {
    dataUrl: `data:${image.media_type ?? "image/png"};base64,${image.b64_json}`,
    model,
    usage: readUsage(json) ?? {
      promptTokens: estimateTokens(prompt),
      completionTokens: 0,
      totalTokens: estimateTokens(prompt),
      estimated: true,
      coutMicros: null,
    },
  };
}

/**
 * Transcription d'une dictée, toujours par OpenRouter quel que soit le
 * fournisseur du chat. Le français est imposé : sur quelques secondes de
 * voix, la détection automatique de la langue se trompe plus souvent
 * qu'elle n'aide, et l'application est en français.
 */
export async function transcrire(audioBase64: string, format: string): Promise<{ texte: string; model: string; usage: Usage }> {
  const baseUrl = texteEnv("OPENROUTER_BASE_URL") ?? "https://openrouter.ai/api/v1";
  // Whisper Turbo : deux fournisseurs « zéro conservation », facturé à la
  // seconde réelle. Voxtral Mini, essayé d'abord, n'en avait aucun qui
  // passe le filtre, et chaque dictée échouait en 404.
  const model = texteEnv("OPENROUTER_STT_MODEL") ?? "openai/whisper-large-v3-turbo";
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/audio/transcriptions`, {
    method: "POST",
    headers: openRouterConfig().headers(),
    body: JSON.stringify({
      model,
      input_audio: { data: audioBase64, format },
      language: "fr",
      // La même exigence que le chat : une voix ne part pas chez un
      // fournisseur qui la garderait.
      provider: preferencesFournisseur(null),
    }),
  });
  await assertOk(res);
  const json = (await res.json()) as {
    text?: string;
    usage?: { cost?: number; input_tokens?: number; output_tokens?: number; total_tokens?: number };
  };
  const u = json.usage;
  const entree = u?.input_tokens ?? 0;
  const sortie = u?.output_tokens ?? 0;
  return {
    texte: nettoyerTranscription(json.text ?? ""),
    model,
    usage: {
      promptTokens: entree,
      completionTokens: sortie,
      totalTokens: u?.total_tokens ?? entree + sortie,
      estimated: !u,
      coutMicros: typeof u?.cost === "number" ? microsDepuisDollars(u.cost) : null,
    },
  };
}

function requestBody(current: ProviderConfig, opts: ChatOptions, stream: boolean) {
  const base = {
    model: effectiveModel(opts.model, false, current.id),
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens,
    stream,
    // Les trois fournisseurs parlent le contrat OpenAI : les outils repartent
    // tels que le client les a déclarés, sans traduction qui les déformerait.
    ...(opts.tools?.length
      ? {
          tools: opts.tools,
          ...(opts.toolChoice != null ? { tool_choice: opts.toolChoice } : {}),
          ...(opts.parallelToolCalls === false ? { parallel_tool_calls: false } : {}),
        }
      : {}),
  };
  if (current.id === "salad") {
    const effort = effortDemande(opts.effort);
    return JSON.stringify({
      ...base,
      // vLLM suit le contrat OpenAI ; l'usage arrive dans le dernier SSE si
      // le serveur le supporte. Le repli est alors explicitement marqué estimé.
      ...(stream ? { stream_options: { include_usage: true } } : {}),
      // Qwen expose un interrupteur de thinking, pas cinq budgets distincts.
      // Les deux niveaux bas le coupent ; les deux hauts l'activent. « auto »
      // ne transmet rien et laisse la configuration vLLM de l'endpoint agir.
      ...(effort
        ? {
            chat_template_kwargs: {
              enable_thinking: effort !== "minimal" && effort !== "low",
            },
          }
        : {}),
    });
  }
  if (current.id === "runpod") {
    return JSON.stringify({
      ...base,
      max_tokens: opts.maxTokens ?? current.defaultMaxTokens,
      ...(stream ? { stream_options: { include_usage: true } } : {}),
      // L'endpoint peut servir n'importe quel modèle : aucun plugin OpenRouter
      // ni paramètre de template propre à Qwen n'est imposé ici.
    });
  }
  const effort = effortDemande(opts.effort);
  return JSON.stringify({
    ...base,
    usage: { include: true },
    ...(effort ? { reasoning: { effort } } : {}),
    // Le bouton Web est une demande explicite de l'utilisateur : le plugin
    // tourne donc une fois, plutôt que le server tool qui laisse le modèle
    // décider de ne pas chercher du tout.
    ...(opts.webSearch
      ? { plugins: [{ id: "web", max_results: 3 }] }
      : {}),
    // Aucun fournisseur qui garde la conversation (voir openrouter-rules).
    provider: preferencesFournisseur(opts.provider),
  });
}

/** Erreur du fournisseur : détails pour le journal serveur uniquement. */
export class ErreurModele extends Error {
  readonly statut: number;
  readonly detail: string;
  constructor(statut: number, statusText: string, detail: string) {
    super(`Le fournisseur a répondu ${statut} ${statusText} — ${detail.slice(0, 500)}`);
    this.name = "ErreurModele";
    this.statut = statut;
    this.detail = detail;
  }
}

async function assertOk(res: Response) {
  if (res.ok) return;
  throw new ErreurModele(res.status, res.statusText, await res.text().catch(() => ""));
}

/** Une erreur peut arriver dans un JSON/SSE dont le statut HTTP était 200. */
function assertNoProviderError(raw: unknown) {
  if (!raw || typeof raw !== "object" || !("error" in raw) || !raw.error) return;
  const error = raw.error;
  const code = typeof error === "object" && "code" in error ? Number(error.code) : NaN;
  const status = Number.isInteger(code) && code >= 400 && code <= 599 ? code : 502;
  const detail = typeof error === "string"
    ? error
    : typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : "Le fournisseur a interrompu la génération.";
  throw new ErreurModele(status, "Erreur de génération", detail);
}

function isTemporarySaladResponse(res: Response, detail: string) {
  if (![502, 503, 504].includes(res.status)) return false;
  const text = detail.toLowerCase();
  return text.includes("replica") || text.includes("container") ||
    text.includes("gateway") || text.includes("not ready") ||
    text.includes("no healthy") || text.includes("unavailable");
}

/**
 * Retours brefs de Gateway avant que la première replica soit prête.
 */
export function saladRetryDelays() {
  // Une replica Salad peut démarrer longtemps. Deux nouvelles tentatives
  // seulement : au-delà, réessayer manuellement est plus honnête que créer
  // une file implicite côté application.
  return [2_000, 5_000];
}

/**
 * Saturation passagère du fournisseur, par opposition à une erreur de modèle
 * ou de clé : la même requête a toutes les chances de passer un peu plus tard.
 */
function estSaturationAmont(res: Response) {
  return res.status === 429 || res.status === 503;
}

/** Trois tentatives au total : au-delà, faire attendre ne sert plus. */
const REPRISES_AMONT = [500, 1_500, 4_000];
/** Un `Retry-After` de plusieurs minutes vaut un échec immédiat et honnête. */
const PLAFOND_REPRISE_MS = 15_000;

/** Le fournisseur dit lui-même quand revenir : en secondes ou en date HTTP. */
function delaiRetryAfter(res: Response) {
  const entete = res.headers.get("retry-after");
  if (!entete) return null;
  const secondes = Number(entete);
  if (Number.isFinite(secondes)) return Math.max(0, secondes * 1000);
  const date = Date.parse(entete);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Sans jitter, toute une salve de clients revient à la même milliseconde. */
function avecJitter(ms: number) {
  return Math.round(ms * (0.75 + Math.random() * 0.5));
}

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    }, { once: true });
  });
}

async function fetchProvider(current: ProviderConfig, opts: ChatOptions, stream: boolean) {
  const timeout = current.timeoutMs ? AbortSignal.timeout(current.timeoutMs) : undefined;
  const signal = timeout
    ? opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout
    : opts.signal;
  const init: RequestInit = {
    method: "POST", headers: current.headers(), body: requestBody(current, opts, stream), signal,
  };
  const retryDelays = current.id === "salad"
    ? saladRetryDelays()
    : [];
  // Deux cas seulement sont rejoués, jamais une erreur de modèle ou de clé :
  // le worker Serverless pas encore prêt, et la saturation du fournisseur.
  // Sans le second, un 429 amont faisait échouer le tout premier message d'un
  // utilisateur, alors qu'une seconde d'attente aurait suffi.
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await fetch(current.endpoint, init);
      const detail = current.id === "salad" && !res.ok ? await res.clone().text().catch(() => "") : "";
      if (isTemporarySaladResponse(res, detail) && attempt < retryDelays.length) {
        await wait(retryDelays[attempt], signal);
        continue;
      }
      if (estSaturationAmont(res) && attempt < REPRISES_AMONT.length) {
        const attente = Math.min(
          delaiRetryAfter(res) ?? avecJitter(REPRISES_AMONT[attempt]),
          PLAFOND_REPRISE_MS,
        );
        await res.body?.cancel().catch(() => {});
        await wait(attente, signal);
        continue;
      }
      return res;
    } catch (error) {
      if (timeout?.aborted && !opts.signal?.aborted) {
        throw new ErreurModele(504, "Timeout", "Le délai du fournisseur est dépassé.");
      }
      throw error;
    }
  }
}

/** Environ quatre caractères par jeton : repli explicitement étiqueté. */
export function estimateTokens(text: string) {
  return Math.max(1, Math.ceil(text.length / 4));
}

function textOf(messages: ChatMessage[]) {
  return messages.map((m) => {
    if (typeof m.content === "string") return m.content;
    // Un tour qui n'a fait qu'appeler des outils n'a pas de texte, mais ses
    // arguments ont bien été générés : les ignorer sous-estimerait l'appel.
    if (!m.content) return (m.tool_calls ?? []).map((appel) => appel.function.arguments).join(" ");
    return m.content.map((p) => p.type === "text" ? p.text : "[image]").join(" ");
  }).join("\n");
}

function readUsage(raw: unknown): Usage | null {
  const u = (raw as { usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number } })?.usage;
  if (!u) return null;
  const prompt = u.prompt_tokens ?? 0;
  const completion = u.completion_tokens ?? 0;
  // `cost` est en dollars et couvre tout ce qu'OpenRouter facture pour cet
  // appel, plugins compris — la recherche web y est donc enfin comptée.
  const cout = typeof u.cost === "number" ? microsDepuisDollars(u.cost) : null;
  return { promptTokens: prompt, completionTokens: completion, totalTokens: u.total_tokens ?? prompt + completion, estimated: false, coutMicros: cout };
}

function estimatedUsage(messages: ChatMessage[], text: string): Usage {
  const promptTokens = estimateTokens(textOf(messages));
  const completionTokens = estimateTokens(text);
  return { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens, estimated: true, coutMicros: null };
}

/** Qwen peut renvoyer le raisonnement brut si son parser vLLM est absent. */
function stripQwenThinking(text: string) {
  const start = text.lastIndexOf("<think>");
  const end = text.lastIndexOf("</think>");
  if (end >= 0) return text.slice(end + "</think>".length).trimStart();
  // Un raisonnement tronqué ne doit jamais être pris pour une réponse.
  if (start >= 0) return text.slice(0, start).trimEnd();
  return text;
}

function thinkingEnabledForSalad(effort: ChatOptions["effort"]) {
  const requested = effortDemande(effort);
  return requested !== "minimal" && requested !== "low";
}

/**
 * La langue est passée par la route, qui l'a lue avant d'ouvrir son flux :
 * les autres appelants (API développeur, PinBot) gardent le français.
 */
export function messagePourUtilisateur(erreur: unknown, langue: Langue = "fr"): string {
  const t = T_ERREURS_MODELE[langue];
  if (!(erreur instanceof ErreurModele)) return t.generique;
  const bas = erreur.detail.toLowerCase();
  if (erreur.statut === 429 || bas.includes("rate limit")) return t.tropDeDemandes;
  if (erreur.statut === 402 || bas.includes("credit") || bas.includes("quota")) return t.indisponibleSuivi;
  if (bas.includes("context") && bas.includes("length")) return t.tropLongue;
  // Tous les modèles ne savent pas appeler des outils, et le fournisseur le dit
  // en 400 ou en 404 : sans ce cas, le client lisait « retirez la pièce jointe ».
  if (bas.includes("tool") && (bas.includes("support") || bas.includes("no endpoints"))) return t.outils;
  if (erreur.statut === 400 || erreur.statut === 422) return t.demandeRefusee;
  if (erreur.statut === 401 || erreur.statut === 403) return t.indisponible;
  if (erreur.statut >= 500 || erreur.statut === 408) return t.serviceMuet;
  return t.generique;
}

/** Un identifiant d'appel pour les fournisseurs qui n'en donnent pas. */
function identifiantDAppel(position: number) {
  return `call_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}${position}`;
}

export async function complete(opts: ChatOptions): Promise<{ text: string; usage: Usage; finish: string | null; toolCalls: AppelOutil[] }> {
  const current = config(opts.llmProvider);
  if (current.id === "anthropic") return completeClaude(current, opts);
  const res = await fetchProvider(current, opts, false);
  await assertOk(res);
  const json = await res.json();
  assertNoProviderError(json);
  const raw: string = json?.choices?.[0]?.message?.content ?? "";
  const text = current.id === "salad" && thinkingEnabledForSalad(opts.effort)
    ? stripQwenThinking(raw)
    : raw;
  const finish: string | null = json?.choices?.[0]?.finish_reason ?? null;
  const toolCalls = appelsDuMessage(json?.choices?.[0]?.message?.tool_calls, identifiantDAppel);
  return { text, usage: readUsage(json) ?? estimatedUsage(opts.messages, text), finish, toolCalls };
}

export async function* streamChat(opts: ChatOptions): AsyncGenerator<StreamChunk> {
  const current = config(opts.llmProvider);
  if (current.id === "anthropic") {
    yield* streamClaude(current, opts);
    return;
  }
  const res = await fetchProvider(current, opts, true);
  await assertOk(res);
  if (!res.body) throw new Error("Le fournisseur n'a renvoyé aucun flux.");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let usage: Usage | null = null;
  let produced = "";
  let finish: string | undefined;
  let ended = false;
  let appels: AppelPartiel[] = [];
  // Si REASONING_PARSER=qwen3 n'est pas activé côté worker, Qwen retourne les
  // tokens <think> dans `content`. On retient alors le flux jusqu'à </think>.
  // Sans balise du tout, il s'agit d'un modèle sans thinking et le buffer est
  // rendu à la fermeture du flux plutôt que perdu.
  let probingQwenThinking =
    current.id === "salad" && thinkingEnabledForSalad(opts.effort);
  let insideQwenThinking = false;
  let qwenBuffer = "";

  const visibleQwenText = (value: string) => {
    if (!probingQwenThinking) return value;
    qwenBuffer += value;

    const end = qwenBuffer.indexOf("</think>");
    if (insideQwenThinking) {
      if (end < 0) {
        qwenBuffer = qwenBuffer.slice(-7);
        return "";
      }
      const visible = qwenBuffer.slice(end + "</think>".length);
      qwenBuffer = "";
      insideQwenThinking = false;
      probingQwenThinking = false;
      return visible;
    }

    const start = qwenBuffer.indexOf("<think>");
    if (end >= 0 && (start < 0 || end < start)) {
      const visible = qwenBuffer.slice(end + "</think>".length);
      qwenBuffer = "";
      probingQwenThinking = false;
      return visible;
    }
    if (start >= 0) {
      const afterStart = qwenBuffer.slice(start + "<think>".length);
      const endAfterStart = afterStart.indexOf("</think>");
      if (endAfterStart >= 0) {
        const visible = afterStart.slice(endAfterStart + "</think>".length);
        qwenBuffer = "";
        probingQwenThinking = false;
        return visible;
      }
      qwenBuffer = afterStart.slice(-7);
      insideQwenThinking = true;
    }
    return "";
  };
  let usageRapporte = false;
  let receivedOutput = false;
  let failed = false;
  const rapporterUsage = () => {
    // Un rejet avant toute génération n'est pas une consommation estimable.
    // L'usage explicitement renvoyé reste prioritaire, même en cas d'échec.
    if (usageRapporte || (failed && !usage && !receivedOutput)) return;
    usageRapporte = true;
    // Le fournisseur a produit — et facturé — ce qui a déjà été streamé, même
    // si le client a fermé le flux en cours de route. Le `yield` final, lui,
    // n'est jamais atteint dans ce cas : sans ce rappel, une génération
    // abandonnée ne consommait aucun quota.
    // `qwenBuffer` n'a pas encore été versé dans `produced` à ce stade : il
    // compte pourtant, le fournisseur l'a bien généré.
    const enAttente = probingQwenThinking ? qwenBuffer : "";
    opts.onUsage?.(usage ?? estimatedUsage(opts.messages, produced + enAttente));
  };

  try {
    while (!ended) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      // Un serveur peut fermer juste après le dernier JSON, sans newline.
      // Il faut encore le lire, notamment pour l'usage et finish_reason.
      if (done && buffer) buffer += "\n";
      let cut: number;
      while ((cut = buffer.indexOf("\n")) !== -1) {
        const rawLine = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        if (!rawLine || rawLine.startsWith(":") || !rawLine.startsWith("data:")) continue;
        const payload = rawLine.slice(5).trim();
        if (payload === "[DONE]") { ended = true; break; }
        let parsed: unknown;
        try { parsed = JSON.parse(payload); }
        catch { throw new ErreurModele(502, "Flux invalide", "Le fournisseur a renvoyé un événement JSON invalide."); }
        usage = readUsage(parsed) ?? usage;
        assertNoProviderError(parsed);
        const choice = (
          parsed as {
            choices?: {
              finish_reason?: string | null;
              delta?: {
                content?: string;
                reasoning?: string;
                reasoning_content?: string;
                tool_calls?: FragmentAppelOutil[];
              };
            }[];
          }
        )?.choices?.[0];
        if (typeof choice?.finish_reason === "string") finish = choice.finish_reason;
        const delta = choice?.delta;
        const reasoning = delta?.reasoning ?? delta?.reasoning_content;
        if (delta?.tool_calls?.length) appels = fusionnerFragments(appels, delta.tool_calls);
        if (reasoning || delta?.content || delta?.tool_calls?.length) receivedOutput = true;
        if (reasoning) yield { type: "reasoning", value: reasoning };
        if (delta?.content) {
          const visible = visibleQwenText(delta.content);
          if (visible) {
            produced += visible;
            yield { type: "text", value: visible };
          }
        }
      }
      if (done) break;
    }
    if (!ended && !finish) throw new ErreurModele(502, "Flux incomplet", "Le flux a été interrompu avant la fin de la réponse.");
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
    rapporterUsage();
  }
  if (insideQwenThinking) {
    throw new ErreurModele(
      502,
      "Réponse incomplète",
      "Le modèle s'est arrêté pendant son raisonnement, sans réponse finale.",
    );
  }
  if (probingQwenThinking && qwenBuffer) {
    produced += qwenBuffer;
    yield { type: "text", value: qwenBuffer };
  }
  // Les appels ne partent qu'ici : un argument JSON n'a de sens qu'entier, et
  // le client doit l'exécuter, pas l'afficher au fil de sa génération.
  const assembles = appelsAssembles(appels, identifiantDAppel);
  if (assembles.length > 0) yield { type: "tool_calls", value: assembles };
  yield { type: "usage", usage: usage ?? estimatedUsage(opts.messages, produced), ...(finish ? { finish } : {}) };
}

// ─── Anthropic ─────────────────────────────────────────────────────────────
// L'API Messages ne parle pas le contrat OpenAI : elle passe par le SDK
// officiel, et `anthropic-rules` traduit à l'aller comme au retour.

/** Un client par appel : le SDK fige `fetch` à sa construction. */
function clientClaude() {
  return new Anthropic({ apiKey: cleAnthropic(), baseURL: texteEnv("ANTHROPIC_BASE_URL") });
}

function parametresClaude(current: ProviderConfig, opts: ChatOptions) {
  const model = effectiveModel(opts.model, false, current.id);
  const { system, messages } = conversationPourClaude(opts.messages);
  const tools = outilsPourClaude(opts.tools);
  const toolChoice = tools.length ? choixOutilPourClaude(opts.toolChoice, opts.parallelToolCalls) : undefined;
  const effort = effortPourClaude(effortDemande(opts.effort));
  return {
    model,
    max_tokens: opts.maxTokens ?? current.defaultMaxTokens ?? 16_000,
    messages,
    ...(system ? { system } : {}),
    // Le prompt système et l'historique se répètent d'un message à l'autre :
    // relus depuis le cache, ils coûtent un dixième du prix.
    cache_control: { type: "ephemeral" as const },
    ...(tools.length ? { tools } : {}),
    ...(toolChoice ? { tool_choice: toolChoice } : {}),
    // Pas de `temperature` : les modèles Claude récents la refusent d'un 400,
    // et la valeur globale du document vaut pour tous les assistants. Pas de
    // `thinking` non plus : chaque modèle applique son propre défaut, et un
    // réglage explicite est refusé par l'un ou l'autre.
    ...(effort ? { output_config: { effort } } : {}),
    ...(accepteRepli(model)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  };
}

/** Les erreurs du SDK dans la forme que `messagePourUtilisateur` sait lire. */
function erreurClaude(error: unknown): unknown {
  if (error instanceof Anthropic.APIUserAbortError) return error;
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new ErreurModele(504, "Timeout", "Le délai du fournisseur est dépassé.");
  }
  if (error instanceof Anthropic.APIError) {
    return new ErreurModele(error.status ?? 502, error.name, error.message);
  }
  return error;
}

async function completeClaude(current: ProviderConfig, opts: ChatOptions) {
  const params = parametresClaude(current, opts);
  try {
    // Toujours par le flux, même sans rien afficher : un gros `max_tokens`
    // non streamé fait échouer le SDK avant même l'envoi.
    const message = await clientClaude().beta.messages
      .stream(params, { signal: opts.signal })
      .finalMessage();
    const text = texteDepuisClaude(message.content);
    return {
      text,
      usage: usageDepuisClaude(params.model, message.usage),
      finish: raisonDArret(message.stop_reason),
      toolCalls: appelsDepuisClaude(message.content),
    };
  } catch (error) {
    throw erreurClaude(error);
  }
}

async function* streamClaude(current: ProviderConfig, opts: ChatOptions): AsyncGenerator<StreamChunk> {
  const params = parametresClaude(current, opts);
  const stream = clientClaude().beta.messages.stream(params, { signal: opts.signal });
  let produced = "";
  let receivedOutput = false;
  let failed = false;
  let usage: Usage | null = null;
  // Jetons d'entrée annoncés dès l'ouverture : si le flux s'arrête avant sa
  // fin, l'entrée a bel et bien été facturée par Anthropic.
  let ouverture: Anthropic.Beta.Messages.BetaUsage | null = null;
  let usageRapporte = false;
  const rapporterUsage = () => {
    if (usageRapporte || (failed && !usage && !ouverture && !receivedOutput)) return;
    usageRapporte = true;
    if (usage) return opts.onUsage?.(usage);
    // Flux coupé : la sortie n'est connue qu'à la fin, on l'estime d'après
    // le texte déjà envoyé, et la ligne le dit.
    if (ouverture) {
      const partiel = usageDepuisClaude(params.model, {
        ...ouverture,
        output_tokens: Math.max(ouverture.output_tokens, estimateTokens(produced)),
      });
      return opts.onUsage?.({ ...partiel, estimated: true });
    }
    opts.onUsage?.(estimatedUsage(opts.messages, produced));
  };

  let final: Anthropic.Beta.Messages.BetaMessage;
  try {
    for await (const event of stream) {
      if (event.type === "message_start") ouverture = event.message.usage;
      if (event.type !== "content_block_delta") continue;
      if (event.delta.type === "text_delta" && event.delta.text) {
        receivedOutput = true;
        produced += event.delta.text;
        yield { type: "text", value: event.delta.text };
      } else if (event.delta.type === "thinking_delta" && event.delta.thinking) {
        receivedOutput = true;
        yield { type: "reasoning", value: event.delta.thinking };
      } else if (event.delta.type === "input_json_delta") {
        receivedOutput = true;
      }
    }
    final = await stream.finalMessage();
    usage = usageDepuisClaude(params.model, final.usage);
  } catch (error) {
    failed = true;
    throw erreurClaude(error);
  } finally {
    // Le client qui ferme le flux ne doit pas laisser tourner la génération.
    if (!stream.ended) stream.abort();
    rapporterUsage();
  }
  // Les appels ne partent qu'entiers, comme pour les autres fournisseurs.
  const appels = appelsDepuisClaude(final.content);
  if (appels.length > 0) yield { type: "tool_calls", value: appels };
  const finish = raisonDArret(final.stop_reason);
  yield { type: "usage", usage, ...(finish ? { finish } : {}) };
}

export function parseJsonObject<T>(raw: string): T | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)) as T; } catch { return null; }
}
