import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import ts from "typescript";
import { z } from "zod";
import { LIMITE_MESSAGES, MESSAGE_TROP_DE_MESSAGES } from "@/lib/api-context-rules";
import {
  completionOpenAI,
  deltaAppels,
  morceauOpenAI,
  plafondDeSortie,
  texteDuMessage,
  traduireMessages,
} from "@/lib/openai-compat-rules";

test("un contenu se lit aussi bien en chaîne qu'en morceaux typés", () => {
  assert.equal(texteDuMessage("  coucou  "), "coucou");
  assert.equal(texteDuMessage([{ type: "text", text: "cou" }, { type: "text", text: "cou" }]), "coucou");
  // Un morceau sans type reste du texte : plusieurs clients l'omettent.
  assert.equal(texteDuMessage([{ text: "coucou" }]), "coucou");
  // Une image n'annule pas le texte qui l'accompagne.
  assert.equal(texteDuMessage([{ type: "image_url" }, { type: "text", text: "coucou" }]), "coucou");
  assert.equal(texteDuMessage(null), "");
  assert.equal(texteDuMessage(undefined), "");
});

test("les consignes sortent de la conversation au lieu d'y tenir un tour", () => {
  const traduit = traduireMessages([
    { role: "system", content: "Réponds court." },
    { role: "developer", content: "En français." },
    { role: "user", content: "coucou" },
    { role: "assistant", content: "Bonjour." },
    // Un rôle inconnu du contrat n'est pas un tour de parole.
    { role: "inconnu", content: "ignoré" },
    { role: "user", content: "   " },
  ]);
  assert.equal(traduit.instructions, "Réponds court.\n\nEn français.");
  assert.deepEqual(traduit.input, [
    { role: "user", content: "coucou" },
    { role: "assistant", content: "Bonjour." },
  ]);
});

test("une boucle d'outils traverse la traduction sans perdre un tour", () => {
  const traduit = traduireMessages([
    { role: "system", content: "Réponds court." },
    { role: "user", content: "Lis le fichier." },
    // Le tour que le modèle vient de rendre : aucun texte, un appel.
    { role: "assistant", content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"chemin":"a.ts"}' } }] },
    { role: "tool", content: "export const a = 1;", tool_call_id: "call_1" },
  ]);
  assert.equal(traduit.instructions, "Réponds court.");
  assert.deepEqual(traduit.input, [
    { role: "user", content: "Lis le fichier." },
    { role: "assistant", content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"chemin":"a.ts"}' } }] },
    { role: "tool", content: "export const a = 1;", tool_call_id: "call_1" },
  ]);
});

test("un résultat d'outil vide reste un résultat", () => {
  // Une commande qui n'écrit rien a réussi : taire son tour ferait relancer
  // l'appel par le modèle, indéfiniment.
  const traduit = traduireMessages([
    { role: "user", content: "Efface le cache." },
    { role: "tool", content: "", tool_call_id: "call_9" },
  ]);
  assert.deepEqual(traduit.input.at(-1), { role: "tool", content: "", tool_call_id: "call_9" });
});

test("sans consigne, rien n'est inventé", () => {
  const traduit = traduireMessages([{ role: "user", content: "coucou" }]);
  assert.equal(traduit.instructions, null);
});

test("un plafond de sortie hors bornes est ramené, pas refusé", () => {
  // Le défaut d'un client prévu pour un autre fournisseur.
  assert.equal(plafondDeSortie(128_000), 8_192);
  assert.equal(plafondDeSortie(16), 64);
  assert.equal(plafondDeSortie(2_048), 2_048);
  assert.equal(plafondDeSortie(null), undefined);
  assert.equal(plafondDeSortie(undefined), undefined);
});

test("une réponse d'outils sort avec tool_calls, sans contenu vide", () => {
  const entete = { id: "chatcmpl-1", modele: "bunny-1", cree: 1_700_000_000 };
  const appels = [{ id: "call_1", type: "function" as const, function: { name: "lire", arguments: "{}" } }];
  const complete = completionOpenAI(entete, "", "tool_calls", appels);
  // `""` est lu comme une réponse finale par plusieurs clients, qui
  // n'exécutent alors aucun outil.
  assert.equal(complete.choices[0].message.content, null);
  assert.deepEqual(complete.choices[0].message.tool_calls, appels);
  assert.equal(complete.choices[0].finish_reason, "tool_calls");

  // Un appel accompagné de texte garde son texte.
  assert.equal(completionOpenAI(entete, "Je lis.", "tool_calls", appels).choices[0].message.content, "Je lis.");
  // Sans appel, la forme ne change pas : aucune clé `tool_calls` n'apparaît.
  assert.equal("tool_calls" in completionOpenAI(entete, "Bonjour.").choices[0].message, false);

  // Les clients accumulent les fragments par `index`.
  assert.deepEqual(deltaAppels(appels), [{ index: 0, ...appels[0] }]);
});

test("la réponse annonce l'assistant demandé, jamais le modèle qui a répondu", () => {
  const entete = { id: "chatcmpl-1", modele: "bunny-1", cree: 1_700_000_000 };
  const complete = completionOpenAI(entete, "Bonjour.");
  assert.equal(complete.model, "bunny-1");
  assert.equal(complete.choices[0].message.content, "Bonjour.");
  assert.equal(complete.choices[0].finish_reason, "stop");
  // Aucun décompte de jetons ne sort : c'est ce que l'indirection protège.
  assert.equal("usage" in complete, false);

  assert.deepEqual(morceauOpenAI(entete, { role: "assistant" }).choices[0], { index: 0, delta: { role: "assistant" }, finish_reason: null });
  assert.deepEqual(morceauOpenAI(entete, {}, true).choices[0], { index: 0, delta: {}, finish_reason: "stop" });
});

/** Charge la route avec ses dépendances fournies, comme pour les autres routes. */
function chargerRoute(dependencies: Record<string, unknown>) {
  const path = "../app/api/v1/chat/completions/route.ts";
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
  const loadedModule = { exports: {} as Record<string, (request: Request) => Promise<Response>> };
  const execute = new Script(`(function(require, module, exports) { ${outputText}\n})`, { filename: path }).runInNewContext({ Response, Request, Headers, URL, ReadableStream, TextEncoder, TextDecoder, AbortSignal, crypto, Date, JSON, Number, Math, console }) as (require: (id: string) => unknown, module: unknown, exports: unknown) => void;
  execute((id) => {
    if (!(id in dependencies)) throw new Error(`Unexpected route dependency: ${id}`);
    return dependencies[id];
  }, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

function fixture(reponse: (corps: Record<string, unknown>) => Response) {
  const vu: { corps: Record<string, unknown> | null; autorisation: string | null } = { corps: null, autorisation: null };
  const dependencies = {
    zod: { z },
    "@/lib/api-context-rules": { LIMITE_MESSAGES, MESSAGE_TROP_DE_MESSAGES },
    "@/lib/openai-compat-rules": { completionOpenAI, deltaAppels, morceauOpenAI, plafondDeSortie, traduireMessages, identifiantDeCompletion: () => "chatcmpl-test" },
    "@/lib/api-generation": {
      genererReponse: async (request: Request) => {
        vu.autorisation = request.headers.get("authorization");
        vu.corps = await request.json();
        return reponse(vu.corps!);
      },
    },
  };
  return { vu, dependencies };
}

function demande(corps: Record<string, unknown>) {
  return new Request("https://test.invalid/api/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer pinai_test" },
    body: JSON.stringify(corps),
  });
}

test("une requête OpenAI devient une génération PinAI sans perdre le jeton", async () => {
  const { vu, dependencies } = fixture(() => Response.json({ output_text: "Bonjour." }));
  const { POST } = chargerRoute(dependencies);

  const result = await POST(demande({
    model: "bunny-1",
    messages: [{ role: "system", content: "Réponds court." }, { role: "user", content: "coucou" }],
    max_tokens: 128_000,
    temperature: 0.4,
  }));

  assert.equal(vu.autorisation, "Bearer pinai_test");
  assert.deepEqual(vu.corps, {
    input: [{ role: "user", content: "coucou" }],
    instructions: "Réponds court.",
    assistant_id: "bunny-1",
    temperature: 0.4,
    max_output_tokens: 8_192,
    stream: false,
  });

  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.object, "chat.completion");
  assert.equal(body.model, "bunny-1");
  assert.equal(body.choices[0].message.content, "Bonjour.");
});

test("les outils d'un client agentique traversent la route, et les appels reviennent", async () => {
  const appels = [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"chemin":"a.ts"}' } }];
  const { vu, dependencies } = fixture(() => Response.json({ output_text: "", finish_reason: "tool_calls", tool_calls: appels }));
  const { POST } = chargerRoute(dependencies);

  const outils = [{ type: "function", function: { name: "lire", description: "Lit un fichier", parameters: { type: "object", properties: { chemin: { type: "string" } } } } }];
  const result = await POST(demande({
    model: "bunny-1",
    messages: [
      { role: "user", content: "Lis a.ts" },
      { role: "assistant", content: null, tool_calls: appels },
      { role: "tool", content: "export const a = 1;", tool_call_id: "call_1" },
    ],
    tools: outils,
    tool_choice: "auto",
    parallel_tool_calls: false,
  }));

  // La déclaration repart telle quelle : son schéma appartient au client.
  assert.deepEqual(vu.corps!.tools, outils);
  assert.equal(vu.corps!.tool_choice, "auto");
  assert.equal(vu.corps!.parallel_tool_calls, false);
  assert.deepEqual(vu.corps!.input, [
    { role: "user", content: "Lis a.ts" },
    { role: "assistant", content: null, tool_calls: appels },
    { role: "tool", content: "export const a = 1;", tool_call_id: "call_1" },
  ]);

  assert.equal(result.status, 200);
  const body = await result.json();
  assert.deepEqual(body.choices[0].message.tool_calls, appels);
  assert.equal(body.choices[0].message.content, null);
  assert.equal(body.choices[0].finish_reason, "tool_calls");
});

test("un appel d'outil streamé part entier, avec sa raison d'arrêt", async () => {
  const appels = [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"chemin":"a.ts"}' } }];
  const ndjson = [
    JSON.stringify({ type: "response.created", session_id: null }),
    JSON.stringify({ type: "response.tool_calls", tool_calls: appels }),
    JSON.stringify({ type: "response.completed", response: { output_text: "", finish_reason: "tool_calls", tool_calls: appels } }),
  ].join("\n");

  const { dependencies } = fixture(() => new Response(ndjson, { headers: { "Content-Type": "application/x-ndjson" } }));
  const { POST } = chargerRoute(dependencies);
  const result = await POST(demande({
    model: "bunny-1",
    messages: [{ role: "user", content: "Lis a.ts" }],
    tools: [{ type: "function", function: { name: "lire" } }],
    stream: true,
  }));

  const evenements = (await result.text()).split("\n\n").filter(Boolean).map((ligne) => ligne.replace(/^data: /, ""));
  assert.equal(evenements.at(-1), "[DONE]");
  const morceaux = evenements.slice(0, -1).map((e) => JSON.parse(e));
  // Un seul morceau porte l'appel, complet, indexé pour l'accumulation client.
  assert.deepEqual(morceaux[1].choices[0].delta.tool_calls, [{ index: 0, ...appels[0] }]);
  assert.equal(morceaux.at(-1).choices[0].finish_reason, "tool_calls");
});

test("une erreur de génération repart telle quelle, avec son statut", async () => {
  const { dependencies } = fixture(() => Response.json({ error: { message: "Crédits insuffisants.", type: "insufficient_credits" } }, { status: 402 }));
  const { POST } = chargerRoute(dependencies);
  const result = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }] }));
  assert.equal(result.status, 402);
  assert.equal((await result.json()).error.type, "insufficient_credits");
});

test("une conversation sans tour de parole est refusée avant d'atteindre la génération", async () => {
  const { vu, dependencies } = fixture(() => Response.json({ output_text: "" }));
  const { POST } = chargerRoute(dependencies);
  const result = await POST(demande({ model: "bunny-1", messages: [{ role: "system", content: "Réponds court." }] }));
  assert.equal(result.status, 400);
  assert.equal(vu.corps, null);
});

test("le flux NDJSON devient un flux d'événements, terminé par [DONE]", async () => {
  const ndjson = [
    JSON.stringify({ type: "response.created", session_id: null }),
    JSON.stringify({ type: "response.output_text.delta", delta: "Bon" }),
    JSON.stringify({ type: "response.output_text.delta", delta: "jour." }),
    JSON.stringify({ type: "response.completed", response: { output_text: "Bonjour." } }),
  ].join("\n");

  const { dependencies } = fixture(() => new Response(ndjson, { headers: { "Content-Type": "application/x-ndjson" } }));
  const { POST } = chargerRoute(dependencies);
  const result = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }], stream: true }));

  assert.match(result.headers.get("Content-Type")!, /text\/event-stream/);
  const texte = await result.text();
  const evenements = texte.split("\n\n").filter(Boolean).map((ligne) => ligne.replace(/^data: /, ""));

  assert.equal(evenements.at(-1), "[DONE]");
  const morceaux = evenements.slice(0, -1).map((e) => JSON.parse(e));
  assert.deepEqual(morceaux[0].choices[0].delta, { role: "assistant" });
  assert.deepEqual(morceaux.slice(1, -1).map((m) => m.choices[0].delta.content), ["Bon", "jour."]);
  assert.equal(morceaux.at(-1).choices[0].finish_reason, "stop");
  assert.equal(morceaux[0].object, "chat.completion.chunk");
});

async function fluxTraduit(source: ReadableStream<Uint8Array> | string) {
  const { dependencies } = fixture(() => new Response(source));
  const { POST } = chargerRoute(dependencies);
  return POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }], stream: true }));
}

test("annuler le flux OpenAI annule le lecteur amont même pendant une lecture", async () => {
  let raison: unknown;
  const source = new ReadableStream<Uint8Array>({ cancel(value) { raison = value; } });
  const response = await fluxTraduit(source);
  const reader = response.body!.getReader();
  await reader.read();
  await reader.cancel("arrêt utilisateur");
  assert.equal(raison, "arrêt utilisateur");
  assert.equal(source.locked, false);
});

test("une erreur en flux n'est jamais suivie d'une fausse réussite", async () => {
  const response = await fluxTraduit(JSON.stringify({ type: "error", error: { message: "Indisponible", type: "provider_error" } }) + "\n");
  const text = await response.text();
  assert.match(text, /provider_error/);
  assert.doesNotMatch(text, /"finish_reason":"stop"/);
  assert.equal(text.endsWith("data: [DONE]\n\n"), true);
});

test("un flux coupé ou mal formé signale une erreur au client", async () => {
  for (const source of [
    JSON.stringify({ type: "response.output_text.delta", delta: "réponse partielle" }) + "\n",
    '{"type":BROKEN}\n',
  ]) {
    const text = await (await fluxTraduit(source)).text();
    assert.match(text, /provider_error/);
    assert.doesNotMatch(text, /"finish_reason":"stop"/);
  }
});

test("le dernier événement sans saut de ligne conserve la raison de fin", async () => {
  const bytes = new TextEncoder().encode([
    JSON.stringify({ type: "response.output_text.delta", delta: "été 🐇" }),
    JSON.stringify({ type: "response.completed", response: { finish_reason: "length" } }),
  ].join("\n"));
  const source = new ReadableStream<Uint8Array>({
    start(controller) { for (const byte of bytes) controller.enqueue(Uint8Array.of(byte)); controller.close(); },
  });
  const text = await (await fluxTraduit(source)).text();
  assert.match(text, /été 🐇/);
  assert.match(text, /"finish_reason":"length"/);
  assert.doesNotMatch(text, /provider_error/);
});

test("une coupure du fournisseur hors flux conserve finish_reason length", async () => {
  const { dependencies } = fixture(() => Response.json({ output_text: "Partiel", finish_reason: "length" }));
  const { POST } = chargerRoute(dependencies);
  const response = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }] }));
  assert.equal((await response.json()).choices[0].finish_reason, "length");
});

test("les fonctions non prises en charge sont refusées avant tout appel facturable", async () => {
  const base = { model: "bunny-1", messages: [{ role: "user", content: "coucou" }] };
  for (const extra of [
    // `functions` est l'ancêtre déprécié de `tools`, qui lui est pris en charge.
    { functions: [{ name: "read_file" }] },
    { response_format: { type: "json_schema", json_schema: {} } },
    { n: 2 },
    { tools: [{ function: { description: "sans nom" } }] },
    { tool_choice: "parfois" },
    { messages: [{ role: "user", content: [{ type: "text", text: "Décris l'image" }, { type: "image_url", image_url: { url: "https://test.invalid/image.png" } }] }] },
  ]) {
    const { vu, dependencies } = fixture(() => Response.json({ output_text: "Inventé" }));
    const { POST } = chargerRoute(dependencies);
    const response = await POST(demande({ ...base, ...extra }));
    assert.equal(response.status, 400, JSON.stringify(extra));
    const body = await response.json();
    assert.equal(body.error.type, "invalid_request_error");
    assert.ok(body.error.param, "le champ refusé est nommé");
    assert.equal(vu.corps, null);
  }
});

test("les options neutres des clients restent compatibles", async () => {
  const { dependencies } = fixture(() => Response.json({ output_text: "Bonjour" }));
  const { POST } = chargerRoute(dependencies);
  const response = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }], tools: [], tool_choice: "none", response_format: { type: "text" }, n: 1 }));
  assert.equal(response.status, 200);
});
