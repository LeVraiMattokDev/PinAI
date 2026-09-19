import assert from "node:assert/strict";
import { test } from "node:test";
import {
  complete,
  defaultMaxTokensForProvider,
  effectiveModel,
  ErreurModele,
  llmProvider,
  normalizeLlmProvider,
  streamChat,
  type ChatMessage,
  type StreamChunk,
  type Usage,
} from "./llm";

const messages: ChatMessage[] = [{ role: "user", content: "Bonjour" }];

async function withRunPod(
  fake: typeof fetch,
  run: () => Promise<void>,
  overrides: Record<string, string | undefined> = {},
) {
  const values: Record<string, string | undefined> = {
    LLM_PROVIDER: "runpod",
    RUNPOD_ENDPOINT_ID: "endpoint-123",
    RUNPOD_BASE_URL: undefined,
    RUNPOD_API_KEY: "runpod-test-secret",
    RUNPOD_MODEL: "served-model",
    RUNPOD_TIMEOUT_MS: "120000",
    RUNPOD_MAX_TOKENS: "1024",
    ...overrides,
  };
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = fake;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function response(text = "Bonjour") {
  return Response.json({
    choices: [{ message: { content: text }, finish_reason: "stop" }],
    usage: { prompt_tokens: 6, completion_tokens: 2, total_tokens: 8 },
  });
}

function sse(events: unknown[]) {
  return new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("") + "data: [DONE]\n\n", {
    headers: { "Content-Type": "text/event-stream" },
  });
}

async function consume(onUsage?: (usage: Usage) => void) {
  const chunks: StreamChunk[] = [];
  for await (const chunk of streamChat({ messages, onUsage })) chunks.push(chunk);
  return chunks;
}

test("RunPod reste distinct de Salad dans le provider persisté", () => {
  assert.equal(normalizeLlmProvider(" RUNPOD "), "runpod");
  assert.equal(normalizeLlmProvider("salad"), "salad");
  assert.equal(normalizeLlmProvider(null), "openrouter");
  assert.equal(normalizeLlmProvider("unknown"), "openrouter");
});

test("RunPod Serverless envoie uniquement les paramètres OpenAI et sa clé Bearer", async () => {
  await withRunPod(
    (async (url, init) => {
      assert.equal(url, "https://api.runpod.ai/v2/endpoint-123/openai/v1/chat/completions");
      assert.equal(init?.method, "POST");
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("authorization"), "Bearer runpod-test-secret");
      assert.equal(headers.get("content-type"), "application/json");
      assert.equal(headers.has("salad-api-key"), false);
      assert.equal(headers.has("http-referer"), false);
      assert.deepEqual(JSON.parse(String(init?.body)), {
        model: "served-model", messages, temperature: 0.3, max_tokens: 777, stream: false,
      });
      assert.ok(init?.signal instanceof AbortSignal);
      return response();
    }) as typeof fetch,
    async () => {
      assert.equal(llmProvider(), "runpod");
      assert.equal(effectiveModel(), "served-model");
      assert.equal(effectiveModel(undefined, true), "served-model");
      assert.equal(effectiveModel("openrouter/utility", true), "served-model");
      assert.equal(defaultMaxTokensForProvider(), 777);
      const result = await complete({ messages, temperature: 0.3, webSearch: true, effort: "high", provider: "Groq" });
      assert.equal(result.text, "Bonjour");
      assert.equal(result.finish, "stop");
      assert.deepEqual(result.usage, {
        promptTokens: 6, completionTokens: 2, totalTokens: 8, estimated: false, coutMicros: null,
      });
    },
    { RUNPOD_MAX_TOKENS: "777" },
  );
});

test("un assistant RunPod remplace le provider global et sélectionne son alias servi", async () => {
  await withRunPod(
    (async (url, init) => {
      assert.equal(url, "https://api.runpod.ai/v2/endpoint-123/openai/v1/chat/completions");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, "custom-adapter");
      assert.equal(body.max_tokens, 321);
      return response();
    }) as typeof fetch,
    async () => {
      await complete({ messages, llmProvider: "runpod", model: " custom-adapter ", maxTokens: 321 });
    },
    { LLM_PROVIDER: "openrouter" },
  );
});

test("la base d'un Pod est prioritaire et normalise le suffixe v1", async () => {
  for (const base of ["https://pod.test", "https://pod.test/", "https://pod.test/v1///"]) {
    await withRunPod(
      (async (url, init) => {
        assert.equal(url, "https://pod.test/v1/chat/completions");
        assert.equal(new Headers(init?.headers).get("authorization"), "Bearer pod-server-key");
        return response();
      }) as typeof fetch,
      async () => { await complete({ messages }); },
      { RUNPOD_BASE_URL: base, RUNPOD_API_KEY: "pod-server-key" },
    );
  }
  await withRunPod(
    (async (url) => {
      assert.equal(url, "https://api.runpod.ai/v2/custom/openai/v1/chat/completions");
      return response();
    }) as typeof fetch,
    async () => { await complete({ messages }); },
    { RUNPOD_BASE_URL: "https://api.runpod.ai/v2/custom/openai/v1/", RUNPOD_ENDPOINT_ID: undefined },
  );
});

test("RunPod refuse une configuration incomplète avant tout appel réseau", async () => {
  for (const name of ["RUNPOD_ENDPOINT_ID", "RUNPOD_MODEL", "RUNPOD_API_KEY"]) {
    await withRunPod(
      (async () => { assert.fail("aucun appel réseau ne doit partir"); }) as typeof fetch,
      async () => {
        await assert.rejects(() => complete({ messages }), (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.match(error.message, new RegExp(name));
          assert.doesNotMatch(error.message, /runpod-test-secret/);
          return true;
        });
      },
      { [name]: " " },
    );
  }
});

test("RunPod SSE conserve le raisonnement séparé et l'usage final une seule fois", async () => {
  await withRunPod(
    (async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.stream, true);
      assert.deepEqual(body.stream_options, { include_usage: true });
      assert.equal(body.chat_template_kwargs, undefined);
      return sse([
        { choices: [{ delta: { reasoning_content: "Réflexion" } }] },
        { choices: [{ delta: { content: "Bon" } }] },
        { choices: [{ delta: { content: "jour" } }] },
        { choices: [], usage: { prompt_tokens: 6, completion_tokens: 4, total_tokens: 10 } },
      ]);
    }) as typeof fetch,
    async () => {
      const reported: Usage[] = [];
      const chunks = await consume((usage) => reported.push(usage));
      assert.deepEqual(chunks.slice(0, 3), [
        { type: "reasoning", value: "Réflexion" }, { type: "text", value: "Bon" }, { type: "text", value: "jour" },
      ]);
      assert.equal(reported.length, 1);
      assert.equal(reported[0].estimated, false);
      assert.equal(reported[0].totalTokens, 10);
      assert.deepEqual(chunks.at(-1), { type: "usage", usage: reported[0] });
    },
  );
});

test("RunPod estime l'usage absent et annule le flux quand le consommateur part", async () => {
  let cancelled = false;
  const reported: Usage[] = [];
  await withRunPod(
    (async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n\n'));
      },
      cancel() { cancelled = true; },
    }))) as typeof fetch,
    async () => {
      for await (const chunk of streamChat({ messages, onUsage: (usage) => reported.push(usage) })) {
        assert.equal(chunk.type, "text");
        break;
      }
      assert.equal(cancelled, true);
      assert.equal(reported.length, 1);
      assert.equal(reported[0].estimated, true);
      assert.equal(reported[0].totalTokens, 4);
    },
  );
});

test("RunPod transmet l'annulation du client sans la transformer en timeout", async () => {
  const controller = new AbortController();
  const reason = new DOMException("Le client a quitté", "AbortError");
  await withRunPod(
    (async (_url, init) => {
      controller.abort(reason);
      assert.equal(init?.signal?.aborted, true);
      throw init?.signal?.reason;
    }) as typeof fetch,
    async () => {
      await assert.rejects(() => complete({ messages, signal: controller.signal }), (error) => error === reason);
    },
  );
});

test("RunPod applique son timeout et retourne une erreur de fournisseur explicite", async (t) => {
  const controller = new AbortController();
  t.mock.method(AbortSignal, "timeout", (delay: number) => {
    assert.equal(delay, 30_000);
    return controller.signal;
  });
  await withRunPod(
    (async (_url, init) => {
      controller.abort(new DOMException("Délai écoulé", "TimeoutError"));
      throw init?.signal?.reason;
    }) as typeof fetch,
    async () => {
      await assert.rejects(() => complete({ messages }), (error) => error instanceof ErreurModele && error.statut === 504);
    },
    { RUNPOD_TIMEOUT_MS: "1" },
  );
});

test("RunPod ne rejoue pas une erreur de clé ou de modèle", async () => {
  for (const status of [400, 401]) {
    let calls = 0;
    await withRunPod(
      (async () => { calls += 1; return new Response("Invalid configuration", { status }); }) as typeof fetch,
      async () => {
        await assert.rejects(() => complete({ messages }), (error) => error instanceof ErreurModele && error.statut === status);
        assert.equal(calls, 1);
      },
    );
  }
});

test("une erreur JSON dans HTTP 200 ne devient pas une réponse vide réussie", async () => {
  await withRunPod(
    (async () => Response.json({ error: { code: 401, message: "Invalid API key" } })) as typeof fetch,
    async () => {
      await assert.rejects(() => complete({ messages }), (error) => error instanceof ErreurModele && error.statut === 401);
    },
  );
});

test("une erreur SSE avant génération ne fabrique pas de consommation", async () => {
  await withRunPod(
    (async () => sse([{ error: { code: 429, message: "Provider overloaded" } }])) as typeof fetch,
    async () => {
      const reported: Usage[] = [];
      await assert.rejects(() => consume((usage) => reported.push(usage)), (error) => error instanceof ErreurModele && error.statut === 429);
      assert.equal(reported.length, 0);
    },
  );
});

test("une erreur SSE après génération conserve le décompte partiel une seule fois", async () => {
  await withRunPod(
    (async () => sse([
      { choices: [{ delta: { content: "Bonjour" } }] },
      { error: { code: "server_error", message: "Worker disconnected" } },
    ])) as typeof fetch,
    async () => {
      const reported: Usage[] = [];
      await assert.rejects(() => consume((usage) => reported.push(usage)), (error) => error instanceof ErreurModele && error.statut === 502);
      assert.equal(reported.length, 1);
      assert.equal(reported[0].estimated, true);
      assert.equal(reported[0].totalTokens, 4);
    },
  );
});

test("l'usage explicite reste compté si une erreur SSE arrive sans texte", async () => {
  await withRunPod(
    (async () => sse([{
      error: { code: 500, message: "Worker failed after computation" },
      usage: { prompt_tokens: 6, completion_tokens: 3, total_tokens: 9 },
    }])) as typeof fetch,
    async () => {
      const reported: Usage[] = [];
      await assert.rejects(() => consume((usage) => reported.push(usage)), ErreurModele);
      assert.equal(reported.length, 1);
      assert.equal(reported[0].estimated, false);
      assert.equal(reported[0].totalTokens, 9);
    },
  );
});
