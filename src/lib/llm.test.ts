import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  complete,
  defaultMaxTokensForProvider,
  generateImage,
  saladRetryDelays,
  ErreurModele,
  messagePourUtilisateur,
  streamChat,
  type ChatMessage,
  type Usage,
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
          assert.deepEqual(body.provider, { only: ["Groq"], allow_fallbacks: false, data_collection: "deny", zdr: true });
          assert.deepEqual(body.plugins, [{ id: "web", max_results: 3 }]);
          return Response.json({
            choices: [{ message: { content: "réponse" }, finish_reason: "stop" }],
            usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
          });
        }) as typeof fetch,
        async () => {
          const result = await complete({
            messages,
            provider: "Groq",
            effort: "low",
            webSearch: true,
          });
          assert.deepEqual(result.usage, {
            promptTokens: 11,
            completionTokens: 7,
            totalTokens: 18,
            estimated: false,
            coutMicros: null,
          });
        },
      );
    },
  );
});

test("OpenRouter génère une image via son endpoint dédié", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1/",
      OPENROUTER_IMAGE_MODEL: "openai/gpt-image-1",
    },
    async () => {
      await withFetch(
        (async (url, init) => {
          assert.equal(url, "https://router.test/v1/images");
          assert.equal(new Headers(init?.headers).get("authorization"), "Bearer openrouter-secret");
          assert.deepEqual(JSON.parse(String(init?.body)), {
            model: "openai/gpt-image-1",
            prompt: "un renard suisse",
          });
          return Response.json({
            data: [{ b64_json: "aW1hZ2U=" }],
            usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 },
          });
        }) as typeof fetch,
        async () => {
          const image = await generateImage("un renard suisse");
          assert.equal(image.dataUrl, "data:image/png;base64,aW1hZ2U=");
          assert.equal(image.model, "openai/gpt-image-1");
          assert.deepEqual(image.usage, {
            promptTokens: 5,
            completionTokens: 7,
            totalTokens: 12,
            estimated: false,
            coutMicros: null,
          });
        },
      );
    },
  );
});

test("SaladCloud transmet la conversation et normalise les tokens", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test/",
      SALAD_MODEL: "vllm",
      SALAD_MAX_TOKENS: "777",
    },
    async () => {
      await withFetch(
        (async (url, init) => {
          assert.equal(url, "https://gateway.salad.test/v1/chat/completions");
          assert.equal(new Headers(init?.headers).get("salad-api-key"), "salad-secret");
          const body = JSON.parse(String(init?.body));
          assert.equal(body.model, "vllm");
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
          assert.equal(defaultMaxTokensForProvider(), 777);
          assert.equal(result.text, "Qwen répond");
          assert.deepEqual(result.usage, {
            promptTokens: 13,
            completionTokens: 5,
            totalTokens: 18,
            estimated: false,
            coutMicros: null,
          });
        },
      );
    },
  );
});

test("SaladCloud signale une configuration manquante sans exposer de secret", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_BASE_URL: undefined,
      SALAD_API_KEY: "salad-secret",
      SALAD_MODEL: "vllm",
    },
    async () => {
      await assert.rejects(
        () => complete({ messages }),
        (error: unknown) =>
          error instanceof Error &&
          error.message.includes("SALAD_BASE_URL") &&
          !error.message.includes("salad-secret"),
      );
    },
  );
});

test("un assistant SaladCloud l'emporte sur le repli global OpenRouter", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
    },
    async () => {
      await withFetch(
        (async (url) => {
          assert.equal(url, "https://gateway.salad.test/v1/chat/completions");
          return Response.json({ choices: [{ message: { content: "Qwen" }, finish_reason: "stop" }] });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages, llmProvider: "salad" });
          assert.equal(result.text, "Qwen");
          assert.equal(result.usage.estimated, true);
        },
      );
    },
  );
});

test("SaladCloud stream SSE rend le texte et le décompte final", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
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
              usage: { promptTokens: 9, completionTokens: 2, totalTokens: 11, estimated: false, coutMicros: null },
            },
          ]);
        },
      );
    },
  );
});

test("un appel d'outil streamé se recolle et n'atteint le client qu'entier", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      const outils = [{ type: "function" as const, function: { name: "lire", parameters: { type: "object" } } }];
      await withFetch(
        (async (_url, init) => {
          const body = JSON.parse(String(init?.body));
          // La déclaration repart telle quelle : les trois fournisseurs parlent
          // le contrat OpenAI.
          assert.deepEqual(body.tools, outils);
          assert.equal(body.tool_choice, "auto");
          assert.equal(body.parallel_tool_calls, false);
          const sse = [
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"lire","arguments":""}}]}}]}\n',
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\\"chemin\\":"}}]}}]}\n',
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"a.ts\\"}"}}]}}],"finish_reason":"tool_calls"}\n',
            'data: {"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":2,"total_tokens":11}}\n',
            "data: [DONE]\n",
          ].join("");
          return new Response(sse);
        }) as typeof fetch,
        async () => {
          const chunks = [];
          for await (const chunk of streamChat({ messages, tools: outils, toolChoice: "auto", parallelToolCalls: false })) chunks.push(chunk);
          // Un seul morceau, une fois le flux terminé : un argument JSON coupé
          // en deux n'est pas exécutable.
          assert.deepEqual(chunks[0], {
            type: "tool_calls",
            value: [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"chemin":"a.ts"}' } }],
          });
          assert.equal(chunks.length, 2);
          assert.equal(chunks[1].type, "usage");
        },
      );
    },
  );
});

test("un modèle sans outils le dit clairement au client", () => {
  const refus = new ErreurModele(404, "Not Found", "No endpoints found that support tool use");
  // Sans ce cas, le message parlait de retirer une pièce jointe.
  assert.match(messagePourUtilisateur(refus), /appels d'outils/);
});

test("un appel d'outil hors flux ressort du message", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      await withFetch(
        (async () => new Response(JSON.stringify({
          choices: [{
            message: { content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "lire", arguments: "{}" } }] },
            finish_reason: "tool_calls",
          }],
        }))) as typeof fetch,
        async () => {
          const result = await complete({ messages, tools: [{ type: "function", function: { name: "lire" } }] });
          assert.deepEqual(result.toolCalls, [{ id: "call_1", type: "function", function: { name: "lire", arguments: "{}" } }]);
          assert.equal(result.text, "");
          assert.equal(result.finish, "tool_calls");
        },
      );
    },
  );
});

test("SaladCloud masque les balises think brutes avant le flux Piney", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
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
              usage: { promptTokens: 12, completionTokens: 2, totalTokens: 14, estimated: true, coutMicros: null },
            },
          ]);
        },
      );
    },
  );
});

test("SaladCloud remonte les erreurs HTTP sans exposer la clé", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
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
              !error.message.includes("salad-secret"),
          );
        },
      );
    },
  );
});

test("SaladCloud limite ses reprises de Gateway", () => {
  assert.deepEqual(saladRetryDelays(), [2_000, 5_000]);
});

test("une saturation du fournisseur est rejouée avant d'échouer", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      let appels = 0;
      await withFetch(
        (async () => {
          appels += 1;
          // Le premier message d'un utilisateur tombait sur ce 429 et
          // échouait, là où une attente très brève suffit.
          if (appels === 1) {
            return new Response('{"error":"rate limit"}', {
              status: 429,
              headers: { "retry-after": "0" },
            });
          }
          return Response.json({
            choices: [{ message: { content: "réponse" }, finish_reason: "stop" }],
          });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages });
          assert.equal(appels, 2);
          assert.equal(result.text, "réponse");
        },
      );
    },
  );
});

test("une erreur de modèle n'est jamais rejouée", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      let appels = 0;
      await withFetch(
        (async () => {
          appels += 1;
          return new Response('{"error":"invalid model"}', { status: 400 });
        }) as typeof fetch,
        async () => {
          await assert.rejects(() => complete({ messages }));
          assert.equal(appels, 1);
        },
      );
    },
  );
});

test("les reprises sont bornées et l'erreur finit par remonter", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      let appels = 0;
      await withFetch(
        (async () => {
          appels += 1;
          return new Response("indisponible", {
            status: 503,
            headers: { "retry-after": "0" },
          });
        }) as typeof fetch,
        async () => {
          await assert.rejects(
            () => complete({ messages }),
            (error: unknown) => error instanceof ErreurModele && error.statut === 503,
          );
          // Trois reprises au plus, donc quatre appels au total.
          assert.equal(appels, 4);
        },
      );
    },
  );
});

test("un flux abandonné consomme quand même le quota", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
    },
    async () => {
      await withFetch(
        (async () => {
          const sse = [
            'data: {"choices":[{"delta":{"content":"Bon"}}]}\n',
            'data: {"choices":[{"delta":{"content":"jour"}}]}\n',
            'data: {"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":2,"total_tokens":11}}\n',
            "data: [DONE]\n",
          ].join("");
          return new Response(sse);
        }) as typeof fetch,
        async () => {
          const compte: Usage[] = [];
          // Le client ferme le flux après le premier morceau : le `yield`
          // d'usage final n'est jamais atteint.
          for await (const chunk of streamChat({
            messages,
            effort: "low",
            onUsage: (usage) => compte.push(usage),
          })) {
            if (chunk.type === "text") break;
          }
          assert.equal(compte.length, 1);
          assert.ok(compte[0].totalTokens > 0);
        },
      );
    },
  );
});

test("une génération menée à terme n'est comptée qu'une fois", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "salad",
      SALAD_API_KEY: "salad-secret",
      SALAD_BASE_URL: "https://gateway.salad.test",
      SALAD_MODEL: "vllm",
    },
    async () => {
      await withFetch(
        (async () => {
          const sse = [
            'data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n',
            'data: {"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":2,"total_tokens":11}}\n',
            "data: [DONE]\n",
          ].join("");
          return new Response(sse);
        }) as typeof fetch,
        async () => {
          const compte: Usage[] = [];
          for await (const chunk of streamChat({
            messages,
            effort: "low",
            onUsage: (usage) => compte.push(usage),
          })) {
            void chunk;
          }
          assert.equal(compte.length, 1);
          assert.deepEqual(compte[0], {
            promptTokens: 9,
            completionTokens: 2,
            totalTokens: 11,
            estimated: false,
            coutMicros: null,
          });
        },
      );
    },
  );
});

test("les secrets SaladCloud ne sont jamais des variables publiques", async () => {
  const source = await readFile(new URL("./llm.ts", import.meta.url), "utf8");
  assert.equal(source.includes("NEXT_PUBLIC_SALAD"), false);
  assert.match(source, /import "server-only"/);
});

test("le coût renvoyé par OpenRouter est converti en micro-dollars", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      await withFetch(
        (async (_url, init) => {
          // C'est ce drapeau qui fait revenir `cost` : sans lui, le quota
          // retomberait silencieusement sur le coût modélisé.
          assert.deepEqual(JSON.parse(String(init?.body)).usage, { include: true });
          return Response.json({
            choices: [{ message: { content: "réponse" }, finish_reason: "stop" }],
            usage: {
              prompt_tokens: 2000,
              completion_tokens: 300,
              total_tokens: 2300,
              // $0,00096 — un message ordinaire sur Rabbit 1.
              cost: 0.00096,
            },
          });
        }) as typeof fetch,
        async () => {
          const result = await complete({ messages });
          assert.equal(result.usage.coutMicros, 960);
          assert.equal(result.usage.estimated, false);
        },
      );
    },
  );
});

test("un fournisseur muet sur le coût laisse le repli décider", async () => {
  await withEnv(
    {
      LLM_PROVIDER: "openrouter",
      OPENROUTER_API_KEY: "openrouter-secret",
      OPENROUTER_BASE_URL: "https://router.test/v1",
      OPENROUTER_MODEL: "openrouter/model",
    },
    async () => {
      await withFetch(
        (async () =>
          Response.json({
            choices: [{ message: { content: "réponse" }, finish_reason: "stop" }],
            usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
          })) as typeof fetch,
        async () => {
          const result = await complete({ messages });
          // Null, et non zéro : zéro serait un appel gratuit, et offrirait le
          // quota. C'est `coutDeLAppel` qui tranche ensuite.
          assert.equal(result.usage.coutMicros, null);
        },
      );
    },
  );
});
