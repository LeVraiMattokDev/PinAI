import assert from "node:assert/strict";
import { test } from "node:test";
import {
  complete,
  defaultMaxTokensForProvider,
  effectiveModel,
  ErreurModele,
  normalizeLlmProvider,
  streamChat,
  type StreamChunk,
  type Usage,
} from "./llm";

type Requete = { url: string; headers: Headers; body: Record<string, unknown> };

async function avecAnthropic(
  reponse: (requete: Requete) => Response,
  run: (requetes: Requete[]) => Promise<void>,
) {
  const valeurs: Record<string, string | undefined> = {
    ANTHROPIC_API_KEY: "sk-ant-test",
    ANTHROPIC_BASE_URL: undefined,
    ANTHROPIC_MODEL: undefined,
    ANTHROPIC_UTILITY_MODEL: undefined,
    ANTHROPIC_MAX_TOKENS: undefined,
  };
  const avant = new Map(Object.keys(valeurs).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(valeurs)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const requetes: Requete[] = [];
  const fetchAvant = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const requete = {
      url: String(input),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    };
    requetes.push(requete);
    return reponse(requete);
  }) as typeof fetch;
  try {
    await run(requetes);
  } finally {
    globalThis.fetch = fetchAvant;
    for (const [k, v] of avant) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function sse(evenements: Record<string, unknown>[]) {
  const corps = evenements
    .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
    .join("");
  return new Response(corps, { headers: { "Content-Type": "text/event-stream" } });
}

const usageInitial = { input_tokens: 1_000, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };

function fluxTexte(texte: string[], stop = "end_turn") {
  return sse([
    { type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: usageInitial } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...texte.map((t) => ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } })),
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 200 } },
    { type: "message_stop" },
  ]);
}

test("Anthropic est un provider persisté à part entière", () => {
  assert.equal(normalizeLlmProvider(" Anthropic "), "anthropic");
  assert.equal(defaultMaxTokensForProvider("anthropic"), 16_000);
  assert.equal(effectiveModel(undefined, false, "anthropic"), "claude-opus-5-5");
  // Le modèle utilitaire du document vise OpenRouter : Claude ne le reçoit pas.
  assert.equal(effectiveModel("z-ai/glm-5.3-flash", true, "anthropic"), "claude-opus-5-5");
  assert.equal(effectiveModel("claude-sonnet-5-5", false, "anthropic"), "claude-sonnet-5-5");
});

test("le flux Claude rend le texte, la fin et un coût mesuré", async () => {
  await avecAnthropic(() => fluxTexte(["Bonjour", " Mathys"]), async (requetes) => {
    const usages: Usage[] = [];
    const chunks: StreamChunk[] = [];
    for await (const chunk of streamChat({
      llmProvider: "anthropic",
      model: "claude-opus-5-5",
      temperature: 0.7,
      effort: "minimal",
      messages: [
        { role: "system", content: "Vous êtes Piney." },
        { role: "user", content: "Salut" },
      ],
      onUsage: (u) => usages.push(u),
    })) chunks.push(chunk);

    assert.deepEqual(chunks.filter((c) => c.type === "text").map((c) => c.value), ["Bonjour", " Mathys"]);
    const fin = chunks.at(-1) as Extract<StreamChunk, { type: "usage" }>;
    assert.equal(fin.finish, "stop");
    assert.equal(fin.usage.promptTokens, 1_000);
    assert.equal(fin.usage.completionTokens, 200);
    assert.equal(fin.usage.coutMicros, 1_000 * 4 + 200 * 20);
    assert.equal(usages.length, 1);

    const { url, headers, body } = requetes[0];
    assert.match(url, /^https:\/\/api\.anthropic\.com\/v1\/messages/);
    assert.equal(headers.get("x-api-key"), "sk-ant-test");
    assert.match(headers.get("anthropic-beta") ?? "", /server-side-fallback-2026-07-01/);
    assert.equal(body.model, "claude-opus-5-5");
    assert.equal(body.system, "Vous êtes Piney.");
    assert.equal(body.max_tokens, 16_000);
    assert.equal(body.fallbacks, "default");
    assert.deepEqual(body.output_config, { effort: "low" });
    assert.deepEqual(body.cache_control, { type: "ephemeral" });
    assert.equal("temperature" in body, false, "les modèles récents refusent la température");
    assert.equal("thinking" in body, false);
  });
});

test("un modèle sans repli serveur n'en reçoit pas la demande", async () => {
  await avecAnthropic(() => fluxTexte(["Oui"]), async (requetes) => {
    await complete({ llmProvider: "anthropic", model: "claude-haiku-5-5", messages: [{ role: "user", content: "?" }] });
    assert.equal("fallbacks" in requetes[0].body, false);
    assert.equal(requetes[0].headers.get("anthropic-beta"), null);
  });
});

test("les appels d'outils reviennent au format OpenAI", async () => {
  await avecAnthropic(() => sse([
    { type: "message_start", message: { id: "msg_2", type: "message", role: "assistant", model: "claude-sonnet-5-5", content: [], stop_reason: null, stop_sequence: null, usage: usageInitial } },
    { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "toolu_1", name: "meteo", input: {} } },
    { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: '{"ville":' } },
    { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: '"Sion"}' } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: 20 } },
    { type: "message_stop" },
  ]), async (requetes) => {
    const resultat = await complete({
      llmProvider: "anthropic",
      model: "claude-sonnet-5-5",
      messages: [{ role: "user", content: "Météo à Sion ?" }],
      tools: [{ type: "function", function: { name: "meteo", parameters: { type: "object", properties: { ville: { type: "string" } } } } }],
      toolChoice: "required",
    });
    assert.equal(resultat.finish, "tool_calls");
    assert.deepEqual(resultat.toolCalls, [
      { id: "toolu_1", type: "function", function: { name: "meteo", arguments: '{"ville":"Sion"}' } },
    ]);
    assert.deepEqual(requetes[0].body.tool_choice, { type: "auto" });
  });
});

test("une erreur de l'API devient une ErreurModele lisible", async () => {
  await avecAnthropic(
    () => Response.json(
      { type: "error", error: { type: "invalid_request_error", message: "model: claude-inexistant" } },
      { status: 404 },
    ),
    async () => {
      await assert.rejects(
        () => complete({ llmProvider: "anthropic", model: "claude-inexistant", messages: [{ role: "user", content: "?" }] }),
        (erreur: unknown) => erreur instanceof ErreurModele && erreur.statut === 404,
      );
    },
  );
});

test("un flux abandonné par le client compte l'entrée facturée", async () => {
  await avecAnthropic(() => fluxTexte(["Un", " long", " texte"]), async () => {
    const usages: Usage[] = [];
    for await (const chunk of streamChat({
      llmProvider: "anthropic",
      model: "claude-opus-5-5",
      messages: [{ role: "user", content: "Racontez" }],
      onUsage: (u) => usages.push(u),
    })) {
      if (chunk.type === "text") break;
    }
    assert.equal(usages.length, 1);
    assert.equal(usages[0].promptTokens, 1_000);
    assert.equal(usages[0].estimated, true);
  });
});
