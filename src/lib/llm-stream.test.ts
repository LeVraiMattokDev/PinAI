import assert from "node:assert/strict";
import { test } from "node:test";
import { streamChat, type Usage } from "./llm";

async function fixture(sse: string, run: (usages: Usage[]) => Promise<void>) {
  const beforeFetch = globalThis.fetch;
  const beforeKey = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "test-only";
  const bytes = new TextEncoder().encode(sse);
  globalThis.fetch = async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) { for (const byte of bytes) controller.enqueue(Uint8Array.of(byte)); controller.close(); },
  }));
  try { await run([]); }
  finally {
    globalThis.fetch = beforeFetch;
    if (beforeKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = beforeKey;
  }
}

async function collect(usages: Usage[]) {
  const chunks = [];
  for await (const chunk of streamChat({
    llmProvider: "openrouter", messages: [{ role: "user", content: "Bonjour" }],
    onUsage: (usage) => { usages.push(usage); },
  })) chunks.push(chunk);
  return chunks;
}

test("SSE : la dernière ligne sans newline conserve le texte, l'usage et length", async () => {
  await fixture('data: {"choices":[{"delta":{"content":"été 🐇"},"finish_reason":"length"}],"usage":{"prompt_tokens":3,"completion_tokens":4,"total_tokens":7}}', async (usages) => {
    const chunks = await collect(usages);
    assert.deepEqual(chunks[0], { type: "text", value: "été 🐇" });
    assert.equal(chunks.at(-1)?.type, "usage");
    assert.equal((chunks.at(-1) as { finish?: string }).finish, "length");
    assert.equal(usages.length, 1);
    assert.equal(usages[0].totalTokens, 7);
  });
});

test("SSE : un EOF sans fin explicite ne transforme pas un JSON tronqué en réussite", async () => {
  await fixture('data: {"choices":[{"delta":{"content":"{\\\"type\\\":\\\"tool\\\""}}]}\n\n', async (usages) => {
    await assert.rejects(() => collect(usages), /interrompu|incomplet/i);
    assert.equal(usages.length, 1, "les jetons déjà produits restent comptés");
  });
});

test("SSE : une erreur dans la dernière ligne remonte, sans facturation inventée", async () => {
  await fixture('data: {"error":{"message":"worker failed","code":503}}', async (usages) => {
    await assert.rejects(() => collect(usages), /worker failed/);
    assert.equal(usages.length, 0);
  });
});

test("SSE : un événement JSON invalide est signalé au lieu d'être perdu", async () => {
  await fixture('data: {bad}\n\ndata: [DONE]\n\n', async (usages) => {
    await assert.rejects(() => collect(usages), /invalide/i);
    assert.equal(usages.length, 0);
  });
});
