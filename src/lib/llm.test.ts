import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  complete,
  coldStartRetryDelays,
  ErreurModele,
  streamChat,
  type ChatMessage,
} from "./llm";

const messages: ChatMessage[] = [
  { role: "system", content: "Tu es Piney." },
  { role: "user", content: "Bonjour" },
  { role: "assistant", content: "Bonjour !" },
  { role: "user", content: "Comment vas-tu ?" },
];

async function withEnv(
  values: Record<string, string | undefined>,
  run: () => Promise<void>,
) {
  const before = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await run();
  } finally {
    for (const [key, value] of before) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function withFetch(fake: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = fake;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test("OpenRouter conserve son contrat HTTP et ses options", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      await withFetch(
        (async (url, init) => {
          assert.equal(url, "https://router.test/v1/chat/completions");
          assert.equal(new Headers(init?.headers).get("authorization"), "Bearer openrouter-secret");
          const body = JSON.parse(String(init?.body));
          assert.equal(body.model, "openrouter/model");
          assert.deepEqual(body.messages, messages);
          assert.deepEqual(body.usage, { include: true });
          assert.deepEqual(body.reasoning, { effort: "low" });
          assert.deepEqual(body.provider, { only: ["Groq"], allow_fallbacks: false });
          return Response.json({
            choices: [{ message: { content: "réponse" }, finish_reason: "stop" }],
            usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
          });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages, provider: "Groq", effort: "low" });
          assert.deepEqual(result.usage, {
            promptTokens: 11,
            completionTokens: 7,
            totalTokens: 18,
            estimated: false,
          });
        },
      );
    },
  );
});

test("RunPod transmet la conversation et normalise les tokens", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "runpod",
      RUNPOD_API_KEY: "runpod-secret",
      RUNPOD_ENDPOINT_ID: "endpoint-123",
      RUNPOD_MODEL: "pinai-test",
    },
    async () => {
      await withFetch(
        (async (url, init) => {
          assert.equal(url, "https://api.runpod.ai/v2/endpoint-123/openai/v1/chat/completions");
          assert.equal(new Headers(init?.headers).get("authorization"), "Bearer runpod-secret");
          const body = JSON.parse(String(init?.body));
          assert.equal(body.model, "pinai-test");
          assert.deepEqual(body.messages, messages);
          assert.equal(body.provider, undefined);
          assert.equal(body.reasoning, undefined);
          assert.deepEqual(body.chat_template_kwargs, { enable_thinking: true });
          return Response.json({
            choices: [{ message: { content: "<think>interne</think>Qwen répond" }, finish_reason: "stop" }],
            usage: { prompt_tokens: 13, completion_tokens: 5, total_tokens: 18 },
          });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages, provider: "Groq", effort: "high" });
          assert.equal(result.text, "Qwen répond");
          assert.deepEqual(result.usage, {
            promptTokens: 13,
            completionTokens: 5,
            totalTokens: 18,
            estimated: false,
          });
        },
      );
    },
  );
});

test("un assistant RunPod l'emporte sur le repli global OpenRouter", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      RUNPOD_API_KEY: "runpod-secret",
      RUNPOD_ENDPOINT_ID: "endpoint-123",
      RUNPOD_MODEL: "pinai-test",
    },
    async () => {
      await withFetch(
        (async (url) => {
          assert.equal(url, "https://api.runpod.ai/v2/endpoint-123/openai/v1/chat/completions");
          return Response.json({ choices: [{ message: { content: "Qwen" }, finish_reason: "stop" }] });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages, llmProvider: "runpod" });
          assert.equal(result.text, "Qwen");
          assert.equal(result.usage.estimated, true);
        },
      );
    },
  );
});

test("RunPod stream SSE rend le texte et le décompte final", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "runpod",
      RUNPOD_API_KEY: "runpod-secret",
      RUNPOD_ENDPOINT_ID: "endpoint-123",
    },
    async () => {
      await withFetch(
        (async (_url, init) => {
          const body = JSON.parse(String(init?.body));
          assert.equal(body.stream, true);
          assert.deepEqual(body.stream_options, { include_usage: true });
          assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
          const sse = [
            'data: {"choices":[{"delta":{"content":"Bon"}}]}\n',
            'data: {"choices":[{"delta":{"content":"jour"}}]}\n',
            'data: {"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":2,"total_tokens":11}}\n',
            "data: [DONE]\n",
          ].join("");
          return new Response(sse);
        }) as typeof fetch,
        async () => {
          const chunks = [];
          for await (const chunk of streamChat({ messages, effort: "low" })) chunks.push(chunk);
          assert.deepEqual(chunks, [
            { type: "text", value: "Bon" },
            { type: "text", value: "jour" },
            {
              type: "usage",
              usage: { promptTokens: 9, completionTokens: 2, totalTokens: 11, estimated: false },
            },
          ]);
        },
      );
    },
  );
});

test("RunPod masque les balises think brutes avant le flux Piney", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "runpod",
      RUNPOD_API_KEY: "runpod-secret",
      RUNPOD_ENDPOINT_ID: "endpoint-123",
    },
    async () => {
      await withFetch(
        (async () => {
          const sse = [
            'data: {"choices":[{"delta":{"content":"<think>raison"}}]}\n',
            'data: {"choices":[{"delta":{"content":"nement</think>Bon"}}]}\n',
            'data: {"choices":[{"delta":{"content":"jour"}}]}\n',
            "data: [DONE]\n",
          ].join("");
          return new Response(sse);
        }) as typeof fetch,
        async () => {
          const chunks = [];
          for await (const chunk of streamChat({ messages, effort: "high" })) chunks.push(chunk);
          assert.deepEqual(chunks, [
            { type: "text", value: "Bon" },
            { type: "text", value: "jour" },
            {
              type: "usage",
              usage: { promptTokens: 12, completionTokens: 2, totalTokens: 14, estimated: true },
            },
          ]);
        },
      );
    },
  );
});

test("RunPod remonte les erreurs HTTP sans exposer la clé", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "runpod",
      RUNPOD_API_KEY: "runpod-secret",
      RUNPOD_ENDPOINT_ID: "endpoint-123",
    },
    async () => {
      await withFetch(
        (async () => new Response('{"error":"invalid model"}', { status: 400 })) as typeof fetch,
        async () => {
          await assert.rejects(
            () => complete({ messages }),
            (error: unknown) =>
              error instanceof ErreurModele &&
              error.statut === 400 &&
              !error.message.includes("runpod-secret"),
          );
        },
      );
    },
  );
});

test("un cold start RunPod conserve un vrai budget de reprise", () => {
  assert.deepEqual(coldStartRetryDelays(180_000), [5_000, 10_000, 20_000, 30_000, 30_000, 30_000]);
  assert.equal(coldStartRetryDelays(180_000).reduce((sum, delay) => sum + delay, 0), 125_000);
  assert.deepEqual(coldStartRetryDelays(30_000), []);
});

test("les secrets RunPod ne sont jamais des variables publiques", async () => {
  const source = await readFile(new URL("./llm.ts", import.meta.url), "utf8");
  assert.equal(source.includes("NEXT_PUBLIC_RUNPOD"), false);
  assert.match(source, /import "server-only"/);
});
