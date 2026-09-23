import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import ts from "typescript";
import { z } from "zod";
import { PINCODE_ACTIVE_STATUSES, pinCodeAdminFilters } from "@/lib/pincode-telemetry-admin";
// Règles pures : la route est éprouvée avec l'arithmétique qui tourne en
// production, pas avec une imitation qui pourrait diverger sans qu'on le voie.
import { sortiePourBudget } from "@/lib/budget-rules";
import { payeParCredits, prixDeLAppel, regularisation, tarifePourLAPI } from "@/lib/credits-rules";
import { designe } from "@/lib/personas-rules";
import { erreursEnFrancais, refusDeValidation, requeteInvalide } from "@/lib/api-erreurs-rules";
import { tooManyRequests } from "@/lib/ratelimit";
import type { StreamChunk, Usage } from "@/lib/llm";

// Exercise the actual route source, with dependencies supplied explicitly so
// tests cannot open the configured database or call a real model provider.
function route(path: string, dependencies: Record<string, unknown>) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
  const loadedModule = { exports: {} as Record<string, (request: Request) => Promise<Response>> };
  const execute = new Script(`(function(require, module, exports) { ${outputText}\n})`, { filename: path }).runInNewContext({ Response, Request, URL, ReadableStream, TextEncoder, AbortSignal, AbortController, DOMException, crypto, console }) as (require: (id: string) => unknown, module: unknown, exports: unknown) => void;
  execute((id) => {
    if (!(id in dependencies)) throw new Error(`Unexpected route dependency: ${id}`);
    return dependencies[id];
  }, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

function fixture() {
  const state = {
    authenticated: true, scopes: ["ai.generate"], source: "PINCODE", kind: "oauth" as "oauth" | "api-key", selectedPersona: "allowed", unlimited: false,
    percent: 42, exceeded: false, limited: false, calls: 0, providerErrors: 0, recordedRequests: 0, quotas: 0, usages: [] as unknown[][],
    output: "Answer", finish: "stop",
    // Un cycle Lite en micro-dollars, largement entamé mais pas épuisé.
    used: 126_000, limit: 300_000, coefficient: 1, providerMax: 8_192, maxTokens: 0,
    // Dix euros de crédits, et un tarif d'assistant ouvert à l'API.
    solde: 10_000_000, debits: 0, reservations: [] as number[], prixEntreeMicros: 750_000, prixSortieMicros: 3_000_000,
    stream: async function* ({ signal, onUsage }: { signal: AbortSignal; onUsage?: (usage: Usage) => void }): AsyncGenerator<StreamChunk> { if (signal.aborted) throw new DOMException("Cancelled", "AbortError"); yield { type: "text", value: "Answer" }; onUsage?.({ promptTokens: 1_000, completionTokens: 200, totalTokens: 1_200, estimated: false, coutMicros: null }); },
  };
  const dependencies = {
    zod: { z },
    "@/lib/api-erreurs-rules": { erreursEnFrancais, refusDeValidation, requeteInvalide },
    "@/lib/api-principal": { authenticateApiPrincipal: async () => state.authenticated ? { id: "credential", userId: "user", kind: state.kind, source: state.source, scopes: state.scopes } : null },
    "@/lib/api-response-messages": { apiGenerationMessages: ({ inputMessages }: { inputMessages: unknown[] }) => inputMessages },
    "@/lib/effort": { EFFORTS: ["auto", "low", "medium", "high"] },
    "@/lib/entitlement": { resolveUserEntitlement: async () => ({ planId: "plan" }) },
    "@/lib/llm": {
      defaultMaxTokensForProvider: () => state.providerMax,
      complete: async (options: { maxTokens: number }) => { state.maxTokens = options.maxTokens; state.calls++; return { text: state.output, finish: state.finish, usage: { promptTokens: 1_000, completionTokens: 200, totalTokens: 1_200, estimated: false, coutMicros: null } }; },
      streamChat: (options: { signal: AbortSignal; onUsage?: (usage: { promptTokens: number; completionTokens: number; totalTokens: number; estimated: boolean; coutMicros: number | null }) => void }) => { state.calls++; return state.stream(options); },
      messagePourUtilisateur: () => "Provider error",
      estimateTokens: (text: string) => Math.max(1, Math.ceil(text.length / 4)),
    },
    "@/lib/budget-rules": { sortiePourBudget },
    "@/lib/credits-rules": { payeParCredits, prixDeLAppel, tarifePourLAPI },
    "@/lib/credits": {
      soldeDeCredits: async () => state.solde,
      // Même arithmétique que la base : le maximum part d'abord, l'écart
      // revient au règlement, et le solde ne descend jamais sous zéro.
      reserverCredits: async (_id: string, montant: number) => {
        if (state.solde < montant) return null;
        state.solde -= montant;
        state.reservations.push(montant);
        return { accountId: "account", entryId: "entry", montantMicros: montant };
      },
      reglerReservation: async (reservation: { montantMicros: number }, reel: number) => {
        const { rendu, supplement } = regularisation(reservation.montantMicros, reel);
        const pris = Math.min(state.solde + rendu, supplement);
        state.solde += rendu - pris;
        const facture = reservation.montantMicros - rendu + pris;
        state.debits += facture;
        return facture;
      },
    },
    // Le slug diffère de l'identifiant interne : c'est tout l'intérêt, et un
    // stub qui les confondrait ne prouverait rien.
    "@/lib/personas": {
      resolvePersona: async () => ({ id: state.selectedPersona, slug: "public-assistant", name: "Public assistant", model: "private-model-id", llmProvider: "provider", coefficient: state.coefficient, prixEntreeMicros: state.prixEntreeMicros, prixSortieMicros: state.prixSortieMicros }),
      // Le filtre par tarif est celui de production : un stub qui déciderait
      // lui-même « ouvert à l'API » ne dirait rien du catalogue réel.
      availablePersonas: async (_planId: string | null, options: { tarifesSeulement?: boolean } = {}) =>
        [{ id: state.selectedPersona, slug: "public-assistant", name: "Public assistant", tagline: "Assistant public", description: null, prixEntreeMicros: state.prixEntreeMicros, prixSortieMicros: state.prixSortieMicros }]
          .filter((p) => !options.tarifesSeulement || tarifePourLAPI(p))
          .map(({ id, slug, name, tagline, description }) => ({ id, slug, name, tagline, description })),
    },
    "@/lib/personas-rules": { designe },
    "@/lib/ratelimit": { clientIp: () => "127.0.0.1", rateLimit: () => ({ ok: !state.limited, retryAfterSeconds: 12 }), tooManyRequests },
    "@/lib/team-knowledge": { retrieveTeamKnowledge: async () => ({ context: "", sources: [] }) },
    "@/lib/usage": {
      quotaFor: async () => { state.quotas++; return { exceeded: state.exceeded, unlimited: state.unlimited, percent: state.percent, used: state.used, limit: state.limit, resetAt: new Date("2026-09-21T00:00:00Z") }; },
      recordUsage: async (...args: unknown[]) => { state.usages.push(args); },
    },
    "@/lib/organizations": { membershipFor: async () => ({}) },
    "@/lib/journal": { journal: { avert: () => {}, erreur: () => {} } },
    "@/lib/pincode-telemetry": { recordPinCodeRequest: async () => { state.recordedRequests++; }, recordPinCodeProviderError: async () => { state.providerErrors++; } },
  };
  // Le catalogue partagé tourne pour de vrai, sur les mêmes doublures.
  (dependencies as Record<string, unknown>)["@/lib/api-catalogue"] = route("../lib/api-catalogue.ts", dependencies);
  return { state, dependencies };
}

function generation(body: Record<string, unknown> = {}, signal?: AbortSignal) {
  return new Request("https://test.invalid/api/v1/responses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: "Build this", assistant_id: "allowed", pincode_task_id: "82ed9f5f-16dc-4824-9961-cf4227f280e8", ...body }), signal });
}

test("usage requires authentication and scope, returning only personal percentage and reset time", async () => {
  const { state, dependencies } = fixture();
  const { GET } = route("../app/api/v1/usage/route.ts", dependencies);
  state.authenticated = false;
  assert.equal((await GET(new Request("https://test.invalid"))).status, 401);
  state.authenticated = true;
  state.scopes = [];
  assert.equal((await GET(new Request("https://test.invalid"))).status, 403);
  assert.equal(state.quotas, 0);
  state.scopes = ["ai.generate"];
  const result = await GET(new Request("https://test.invalid"));
  assert.deepEqual(await result.json(), { remaining_percent: 58, reset_at: "2026-09-21T00:00:00.000Z" });
  assert.match(result.headers.get("Cache-Control")!, /no-store/);
  state.unlimited = true;
  assert.equal((await (await GET(new Request("https://test.invalid"))).json()).remaining_percent, null);

  // Une clé qui se paie aux crédits reçoit son solde, pas le pourcentage d un
  // forfait que ses appels n entament pas.
  state.source = "API";
  const credits = await (await GET(new Request("https://test.invalid"))).json();
  assert.deepEqual(credits, { remaining_percent: null, credits_remaining_micros: 10_000_000, reset_at: null });
});

test("the catalogue advertises only assistants the generation endpoint will serve", async () => {
  const { state, dependencies } = fixture();
  const { GET } = route("../app/api/v1/models/route.ts", dependencies);
  const demande = () => new Request("https://test.invalid/api/v1/models", { headers: { Authorization: "Bearer pinai_test" } });

  // PinCode consomme le forfait : un assistant sans tarif API lui reste ouvert.
  state.source = "PINCODE";
  state.prixEntreeMicros = 0;
  state.prixSortieMicros = 0;
  const pourPinCode = await (await GET(demande())).json();
  assert.deepEqual(pourPinCode.data.map((m: { id: string }) => m.id), ["public-assistant"]);
  assert.equal(pourPinCode.default_id, "public-assistant");

  // Une clé API se paie aux crédits. Sans tarif, la génération répondra 403 :
  // annoncer l'assistant ici donnait un catalogue entièrement injoignable.
  state.source = "API";
  const sansTarif = await (await GET(demande())).json();
  assert.deepEqual(sansTarif.data, []);
  assert.equal(sansTarif.default_id, null);

  state.prixEntreeMicros = 750_000;
  state.prixSortieMicros = 3_000_000;
  const avecTarif = await (await GET(demande())).json();
  assert.deepEqual(avecTarif.data.map((m: { id: string }) => m.id), ["public-assistant"]);
  assert.equal(avecTarif.default_id, "public-assistant");
});

test("a named assistant that cannot be served is refused, never silently swapped", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  state.source = "API";
  state.selectedPersona = "fallback";

  const refus = await POST(generation({ pincode_task_id: undefined }));
  assert.equal(refus.status, 404);
  assert.equal((await refus.json()).error.type, "model_unavailable");
  assert.equal(state.calls, 0);
  assert.equal(state.debits, 0);

  // Sans assistant demandé, le repli reste la bonne réponse : on ne casse pas
  // une génération parce qu'un assistant a été retiré du catalogue.
  assert.equal((await POST(generation({ assistant_id: null, pincode_task_id: undefined }))).status, 200);
  assert.equal(state.calls, 1);
});

test("PinCode API keys charge credits and preserve telemetry even when the plan is exhausted", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  state.kind = "api-key";
  state.exceeded = true;
  const result = await POST(generation());
  assert.equal(result.status, 200);
  assert.equal(state.quotas, 0);
  assert.equal(state.debits, 1_350);
  assert.equal(state.recordedRequests, 1);
  assert.equal(state.usages[0][5], "PINCODE");
  assert.equal(state.usages[0][6], 1_350);
  assert.equal(state.usages[0][7], true);
  assert.deepEqual((await result.json()).usage, { remaining_percent: null, credits_remaining_micros: 9_998_650 });
});

test("the PinAI account connection uses quota even when there are no API credits", async () => {
  const { state, dependencies } = fixture();
  state.solde = 0;
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  assert.equal((await POST(generation())).status, 200);
  assert.equal(state.debits, 0);
  assert.ok(state.quotas > 0);
  assert.equal(state.recordedRequests, 1);
  assert.equal(state.usages[0][5], "PINCODE");
  assert.equal(state.usages[0][7], false);
});

test("a PinCode API key with no credits cannot spend the available plan quota", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  state.solde = 0;
  state.used = 0;
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const result = await POST(generation());
  assert.equal(result.status, 402);
  assert.equal((await result.json()).error.type, "insufficient_credits");
  assert.equal(state.quotas, 0);
  assert.equal(state.calls, 0);
  assert.equal(state.usages.length, 0);
});

test("PinCode API usage and model catalog follow credits instead of application provenance", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  state.prixEntreeMicros = 0;
  const { GET: usage } = route("../app/api/v1/usage/route.ts", dependencies);
  const { GET: models } = route("../app/api/v1/models/route.ts", dependencies);
  const request = new Request("https://test.invalid");
  assert.deepEqual(await (await usage(request)).json(), { remaining_percent: null, credits_remaining_micros: 10_000_000, reset_at: null });
  assert.equal(state.quotas, 0);
  const catalog = await (await models(request)).json();
  assert.deepEqual(catalog.data, []);
  assert.equal(catalog.default_id, null);
});

test("a streaming PinCode API request records credit billing without losing application source", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const response = await POST(generation({ stream: true }));
  const events = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(events.at(-1).type, "response.completed");
  assert.equal(events.at(-1).usage.credits_remaining_micros, 9_998_650);
  assert.equal(state.debits, 1_350);
  assert.equal(state.usages[0][5], "PINCODE");
  assert.equal(state.usages[0][7], true);
  assert.equal(state.quotas, 0);
});

test("PinCode cannot silently fall back from an unavailable or omitted assistant", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  state.selectedPersona = "fallback";
  assert.equal((await POST(generation())).status, 403);
  assert.equal((await POST(generation({ assistant_id: null }))).status, 403);
  assert.equal(state.calls, 0);
  assert.equal(state.recordedRequests, 0);
});

test("invalid input and exhausted quota do not record model calls", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  assert.equal((await POST(generation({ input: [{ role: "assistant", content: "No user message" }] }))).status, 400);
  state.exceeded = true;
  assert.equal((await POST(generation())).status, 402);
  assert.equal(state.calls, 0);
  assert.equal(state.recordedRequests, 0);
});

test("a call that would not fit in the remaining cycle is refused before it runs", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);

  // Le cycle n'est pas dépassé, mais même une courte réponse ne tient plus.
  state.exceeded = false;
  state.used = 299_990;
  state.limit = 300_000;
  const refus = await POST(generation());
  assert.equal(refus.status, 402);
  assert.equal(((await refus.json()) as { error: { type: string } }).error.type, "quota_error");
  // Rien n'a été demandé au fournisseur : c'est ce qui borne le dépassement.
  assert.equal(state.calls, 0);
  assert.equal(state.recordedRequests, 0);

  // Le même appel passe dès qu'il reste de quoi le payer.
  state.used = 0;
  assert.equal((await POST(generation())).status, 200);
  assert.equal(state.calls, 1);
});

test("stream consumer cancellation reaches the provider and is not a provider error", async () => {
  const { state, dependencies } = fixture();
  let aborted = false;
  let providerFinished!: () => void;
  const finished = new Promise<void>((resolve) => { providerFinished = resolve; });
  state.stream = async function* ({ signal }) {
    try {
      if (!signal.aborted) await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
      aborted = signal.aborted;
      throw new DOMException("Cancelled", "AbortError");
    } finally { providerFinished(); }
  };
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const result = await POST(generation({ stream: true }));
  const reader = result.body!.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value), /response.created/);
  await reader.cancel("user cancelled");
  await finished;
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(aborted, true);
  assert.equal(state.providerErrors, 0);
});

test("successful output does not expose technical routing identifiers", async () => {
  const { dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const result = await POST(generation());
  assert.equal(result.status, 200);
  const text = await result.text();
  assert.doesNotMatch(text, /private-model-id|llmProvider/);
  assert.match(text, /Answer/);
});

test("admin checks authorization before maintenance or queries", async () => {
  const { GET } = route("../app/api/admin/pincode/route.ts", {
    "@/lib/admin": { requireAdmin: async () => ({ error: new Response(null, { status: 403 }) }) },
    "@/lib/prisma": { prisma: {} },
    "@/lib/pincode-telemetry-admin": { PINCODE_ACTIVE_STATUSES, pinCodeAdminFilters },
    "@/lib/pincode-telemetry": { maintainPinCodeTelemetry: () => { throw new Error("Unauthorized maintenance"); } },
  });
  assert.equal((await GET(new Request("https://test.invalid/api/admin/pincode"))).status, 403);
});

test("admin pagination clamps to final page and all aggregates share the literal search filter", async () => {
  type Query = { where: unknown; [key: string]: unknown };
  const queries: { method: string; query: Query }[] = [];
  let filter: unknown;
  const db = { pinCodeTask: {
    count: async (query: Query) => { const first = filter === undefined; if (first) filter = query.where; queries.push({ method: "count", query }); return first ? 51 : 0; },
    groupBy: async (query: Query) => { queries.push({ method: "groupBy", query }); return []; },
    aggregate: async (query: Query) => { queries.push({ method: "aggregate", query }); return { _avg: { durationMs: null }, _sum: { requestCount: 4, toolErrorCount: 2, providerErrorCount: 1 } }; },
    findMany: async (query: Query) => { queries.push({ method: "findMany", query }); return []; },
  } };
  const { GET } = route("../app/api/admin/pincode/route.ts", {
    "@/lib/admin": { requireAdmin: async () => ({}) },
    "@/lib/prisma": { prisma: db },
    "@/lib/pincode-telemetry-admin": { PINCODE_ACTIVE_STATUSES, pinCodeAdminFilters },
    "@/lib/pincode-telemetry": { maintainPinCodeTelemetry: async () => {} },
  });
  const search = "'; DROP TABLE users; --";
  const params = new URLSearchParams({ q: search, status: "WARNING", error_kind: "PROVIDER", page: "9999" });
  const response = await GET(new Request(`https://test.invalid/api/admin/pincode?${params}`));
  const data = await response.json();
  assert.equal(data.page, 3);
  assert.equal(data.pages, 3);
  assert.equal(data.summary.tasks, 51);
  const rows = queries.find(({ method }) => method === "findMany")!.query;
  assert.equal(rows.skip, 50);
  assert.equal(rows.take, 25);
  for (const { query } of queries) {
    assert.ok(query.where === filter || (query.where as { AND: unknown[] }).AND[0] === filter);
  }
  assert.ok(JSON.stringify(filter).includes(search));
  assert.match(response.headers.get("Cache-Control")!, /no-store/);
});

test("expired or absent tasks do not expose retained event details", async () => {
  const { GET } = route("../app/api/admin/pincode/route.ts", {
    "@/lib/admin": { requireAdmin: async () => ({}) },
    "@/lib/prisma": { prisma: { pinCodeTask: { findFirst: async () => null }, pinCodeTaskEvent: { findMany: () => { throw new Error("Expired events read"); } } } },
    "@/lib/pincode-telemetry-admin": { PINCODE_ACTIVE_STATUSES, pinCodeAdminFilters },
    "@/lib/pincode-telemetry": { maintainPinCodeTelemetry: async () => {} },
  });
  assert.equal((await GET(new Request("https://test.invalid/api/admin/pincode?task_id=expired"))).status, 404);
});

test("an API key is billed to credits, never to the plan allowance", async () => {
  const { state, dependencies } = fixture();
  state.source = "API";
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);

  const res = await POST(generation({ pincode_task_id: undefined }));
  assert.equal(res.status, 200);
  // Le quota du forfait n'est même pas consulté : les deux bourses sont
  // séparées, et épuiser l'une ne doit jamais couper l'autre.
  assert.equal(state.quotas, 0);
  // 1 000 jetons lus à 0,75 € le million et 200 écrits à 3,00 € : 750 + 600
  // micro-euros. C'est la sortie qui pèse, malgré cinq fois moins de jetons.
  assert.equal(state.debits, 1_350);
});

test("an API call is refused when the assistant carries no public tariff", async () => {
  const { state, dependencies } = fixture();
  state.source = "API";
  state.prixEntreeMicros = 0;
  state.prixSortieMicros = 0;
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);

  const res = await POST(generation({ pincode_task_id: undefined }));
  assert.equal(res.status, 403);
  // Rien n'est parti chez le fournisseur : un assistant sans tarif serait
  // servi gratuitement, et la sortie est la partie chère.
  assert.equal(state.calls, 0);
});

test("an empty credit balance stops the API without touching the plan", async () => {
  const { state, dependencies } = fixture();
  state.source = "API";
  state.solde = 0;
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);

  const res = await POST(generation({ pincode_task_id: undefined }));
  assert.equal(res.status, 402);
  assert.equal(((await res.json()) as { error: { type: string } }).error.type, "insufficient_credits");
  assert.equal(state.calls, 0);
  assert.equal(state.quotas, 0);
});

test("PinCode accepts the public slug as well as the identifier it stored", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);

  // Le nom public annoncé par /v1/models.
  assert.equal((await POST(generation({ assistant_id: "public-assistant" }))).status, 200);
  // La casse ne doit pas faire échouer quelqu'un qui recopie une doc.
  assert.equal((await POST(generation({ assistant_id: "Public-Assistant" }))).status, 200);
  // Et le cuid que les sessions déjà installées ont enregistré : le refuser
  // couperait ces postes au premier message.
  assert.equal((await POST(generation({ assistant_id: state.selectedPersona }))).status, 200);
  assert.equal(state.calls, 3);
});


test("Hare uses the remaining quota with a bounded shorter response", async () => {
  const { state, dependencies } = fixture();
  state.coefficient = 7;
  state.used = 295_000;
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const result = await POST(generation());
  assert.equal(result.status, 200);
  assert.equal(state.calls, 1);
  assert.ok(state.maxTokens >= 64 && state.maxTokens < 8_192);
  assert.equal(state.debits, 0);
});

test("the provider receives the same maximum used for the credit preflight", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  assert.equal((await POST(generation())).status, 200);
  assert.equal(state.maxTokens, 8_192);
  state.providerMax = 1_024;
  assert.equal((await POST(generation())).status, 200);
  assert.equal(state.maxTokens, 1_024);
  assert.equal((await POST(generation({ max_output_tokens: 512 }))).status, 200);
  assert.equal(state.maxTokens, 512);
});

test("a failed PinCode stream finishes its credit accounting before closing", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  let debitStarted!: () => void;
  let releaseDebit!: () => void;
  const started = new Promise<void>((resolve) => { debitStarted = resolve; });
  const pendingDebit = new Promise<void>((resolve) => { releaseDebit = resolve; });
  const regler = dependencies["@/lib/credits"].reglerReservation;
  dependencies["@/lib/credits"].reglerReservation = async (reservation, reel) => {
    debitStarted();
    await pendingDebit;
    return regler(reservation, reel);
  };
  state.stream = async function* ({ onUsage }) {
    yield { type: "text", value: "Partial answer" };
    onUsage?.({ promptTokens: 1_000, completionTokens: 200, totalTokens: 1_200, estimated: false, coutMicros: null });
    throw new Error("Provider interrupted");
  };
  const { genererReponse: POST } = route("../lib/api-generation.ts", dependencies);
  const response = await POST(generation({ stream: true }));
  let closed = false;
  const body = response.text().then((text) => { closed = true; return text; });
  await started;
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(closed, false);
  releaseDebit();
  assert.match(await body, /provider_error/);
  assert.ok(state.debits > 0);
  assert.equal(state.usages.length, 1);
  assert.equal(state.usages[0][7], true);
});

test("les routes publiques gardent des erreurs typées, y compris pour 429", async () => {
  const { state, dependencies } = fixture();
  const { GET: usage } = route("../app/api/v1/usage/route.ts", dependencies);
  state.authenticated = false;
  assert.equal((await (await usage(generation())).json()).error.type, "authentication_error");
  state.authenticated = true;
  state.scopes = [];
  assert.equal((await (await usage(generation())).json()).error.type, "permission_error");
  state.scopes = ["ai.generate"];
  state.limited = true;
  const { GET: models } = route("../app/api/v1/models/route.ts", dependencies);
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  for (const handler of [usage, models, genererReponse]) {
    const response = await handler(generation());
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "12");
    assert.equal((await response.json()).error.type, "rate_limit_error");
  }
  assert.equal(state.calls, 0);
});

test("160 messages annoncés par l'API sont traités, sans dépasser le budget de contexte", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  const input = Array.from({ length: 160 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `Message ${i}` }));
  assert.equal((await genererReponse(generation({ input }))).status, 200);
  assert.equal((await genererReponse(generation({ input: [...input, { role: "user", content: "161" }] }))).status, 400);
  assert.equal((await genererReponse(generation({ input: input.map((m) => ({ ...m, content: "x".repeat(1000) })) }))).status, 400);
  assert.equal((await genererReponse(generation({ input: [{ role: "user", content: "  " }] }))).status, 400);
  assert.equal(state.calls, 1);
});

test("l'API propage length et refuse les réponses vides après comptabilisation", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  state.finish = "length";
  const response = await genererReponse(generation());
  assert.equal((await response.json()).finish_reason, "length");
  assert.match(response.headers.get("Cache-Control")!, /no-store/);
  state.output = "";
  assert.equal((await genererReponse(generation())).status, 502);
  assert.equal(state.usages.length, 2);
  state.stream = async function* ({ onUsage }) {
    const usage = { promptTokens: 4, completionTokens: 2, totalTokens: 6, estimated: false, coutMicros: null };
    yield { type: "text", value: "Réponse partielle" };
    onUsage?.(usage);
    yield { type: "usage", usage, finish: "length" };
  };
  const events = (await (await genererReponse(generation({ stream: true }))).text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(events.at(-1).response.finish_reason, "length");
  assert.equal(state.usages.length, 3);
});

test("une sortie vide échoue en flux, sauf filtrage explicite du fournisseur", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  state.output = "";
  state.stream = async function* ({ onUsage }) {
    const usage = { promptTokens: 4, completionTokens: 0, totalTokens: 4, estimated: false, coutMicros: null };
    onUsage?.(usage);
    yield { type: "usage", usage, finish: state.finish };
  };
  const vide = (await (await genererReponse(generation({ stream: true }))).text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(vide.at(-1).type, "error");
  assert.equal(vide.at(-1).error.type, "provider_error");
  assert.equal(vide.some((event) => event.type === "response.completed"), false);
  assert.equal(state.usages.length, 1);

  state.finish = "content_filter";
  const filtre = await genererReponse(generation());
  assert.equal(filtre.status, 200);
  assert.equal((await filtre.json()).finish_reason, "content_filter");
  const fluxFiltre = (await (await genererReponse(generation({ stream: true }))).text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(fluxFiltre.at(-1).type, "response.completed");
  assert.equal(fluxFiltre.at(-1).response.finish_reason, "content_filter");
  assert.equal(state.usages.length, 3);
});

test("deux appels simultanés ne passent pas sur le même solde", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  state.source = "API";
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  // Le premier appel dit ce qu'une réservation bloque pour cette demande.
  assert.equal((await genererReponse(generation({ pincode_task_id: undefined }))).status, 200);
  const reserve = state.reservations[0];
  assert.ok(reserve > 1_350, "le plafond de sortie est réservé, pas seulement l'usage");

  // Un solde qui couvre un appel, et pas deux : l'ancien contrôle par simple
  // lecture laissait passer les deux.
  state.solde = reserve + 1;
  state.debits = 0;
  let liberer!: () => void;
  const enAttente = new Promise<void>((resolve) => { liberer = resolve; });
  const complete = dependencies["@/lib/llm"].complete;
  dependencies["@/lib/llm"].complete = async (options: { maxTokens: number }) => { await enAttente; return complete(options); };
  const premier = genererReponse(generation({ pincode_task_id: undefined }));
  const second = await genererReponse(generation({ pincode_task_id: undefined }));
  assert.equal(second.status, 402);
  assert.equal((await second.json()).error.type, "insufficient_credits");
  liberer();
  assert.equal((await premier).status, 200);
  // L'écart entre réservation et usage réel revient au compte.
  assert.equal(state.debits, 1_350);
  assert.equal(state.solde, reserve + 1 - 1_350);
});

test("une panne avant toute génération rend la réservation entière", async () => {
  const { state, dependencies } = fixture();
  state.kind = "api-key";
  state.source = "API";
  dependencies["@/lib/llm"].complete = async () => { throw new Error("Fournisseur indisponible"); };
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  assert.equal((await genererReponse(generation({ pincode_task_id: undefined }))).status, 502);
  assert.equal(state.reservations.length, 1);
  assert.equal(state.solde, 10_000_000);
  assert.equal(state.debits, 0);
  assert.equal(state.usages.length, 0);

  state.stream = async function* () { throw new Error("Fournisseur indisponible"); };
  const flux = await (await genererReponse(generation({ pincode_task_id: undefined, stream: true }))).text();
  assert.match(flux, /provider_error/);
  assert.equal(state.solde, 10_000_000);
  assert.equal(state.debits, 0);
});

test("le corps n'est lu qu'après l'authentification, et ses défauts sont nommés en français", async () => {
  const { state, dependencies } = fixture();
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  const corpsCasse = () => new Request("https://test.invalid/api/v1/responses", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{pas du json" });

  state.authenticated = false;
  assert.equal((await genererReponse(corpsCasse())).status, 401);

  state.authenticated = true;
  const casse = await genererReponse(corpsCasse());
  assert.equal(casse.status, 400);
  assert.match((await casse.json()).error.message, /JSON valide/);

  const tropLong = await (await genererReponse(generation({ max_output_tokens: 10 }))).json();
  assert.equal(tropLong.error.type, "invalid_request_error");
  assert.equal(tropLong.error.param, "max_output_tokens");
  assert.match(tropLong.error.message, /^max_output_tokens : Trop petit/);
  assert.equal(state.calls, 0);
});

test("un assistant se consulte seul, par son slug ou son ancien identifiant", async () => {
  const { state, dependencies } = fixture();
  const { GET } = route("../app/api/v1/models/[id]/route.ts", dependencies) as unknown as Record<string, (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>>;
  const lire = (id: string) => GET(new Request(`https://test.invalid/api/v1/models/${id}`), { params: Promise.resolve({ id }) });

  const trouve = await lire("public-assistant");
  assert.equal(trouve.status, 200);
  assert.deepEqual(await trouve.json(), { id: "public-assistant", object: "model", owned_by: "pinstudio", name: "Public assistant", description: "Assistant public", available: true });
  assert.equal((await (await lire("allowed")).json()).id, "public-assistant");

  const absent = await lire("inconnu");
  assert.equal(absent.status, 404);
  assert.equal((await absent.json()).error.type, "model_unavailable");

  // Même filtre que la liste : une clé sans tarif publié ne voit rien.
  state.source = "API";
  state.prixSortieMicros = 0;
  assert.equal((await lire("public-assistant")).status, 404);

  state.authenticated = false;
  assert.equal((await lire("public-assistant")).status, 401);
});

test("un échec de comptabilisation ferme proprement le flux au lieu de le couper", async () => {
  const { state, dependencies } = fixture();
  dependencies["@/lib/usage"].recordUsage = async () => { throw new Error("Base indisponible"); };
  const { genererReponse } = route("../lib/api-generation.ts", dependencies);
  const texte = await (await genererReponse(generation({ stream: true }))).text();
  const evenements = texte.trim().split("\n").map((ligne) => JSON.parse(ligne));
  assert.equal(evenements.at(-1).type, "error");
  assert.equal(state.calls, 1);
});
