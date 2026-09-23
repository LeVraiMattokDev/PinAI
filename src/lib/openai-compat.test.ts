import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import ts from "typescript";
import { z } from "zod";
import {
  completionOpenAI,
  morceauOpenAI,
  plafondDeSortie,
  texteDuMessage,
  traduireMessages,
} from "@/lib/openai-compat-rules";
import { erreursEnFrancais, refusDeValidation, requeteInvalide, type Preparation } from "@/lib/api-erreurs-rules";
import { EFFORTS } from "@/lib/effort";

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
    { role: "tool", content: "ignoré" },
    { role: "user", content: "   " },
  ]);
  assert.equal(traduit.instructions, "Réponds court.\n\nEn français.");
  assert.deepEqual(traduit.input, [
    { role: "user", content: "coucou" },
    { role: "assistant", content: "Bonjour." },
  ]);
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
    "@/lib/openai-compat-rules": { completionOpenAI, morceauOpenAI, plafondDeSortie, traduireMessages, identifiantDeCompletion: () => "chatcmpl-test" },
    "@/lib/api-erreurs-rules": { erreursEnFrancais, refusDeValidation, requeteInvalide },
    "@/lib/effort": { EFFORTS },
    // La génération reçoit la requête d'origine et la traduction : c'est elle
    // qui authentifie, une seule fois, avant que le corps soit lu.
    "@/lib/api-generation": {
      genererReponse: async (request: Request, preparer: (brut: unknown) => Preparation) => {
        vu.autorisation = request.headers.get("authorization");
        const preparation = preparer(await request.json());
        if ("refus" in preparation) return preparation.refus;
        vu.corps = JSON.parse(JSON.stringify(preparation.corps)) as Record<string, unknown>;
        return reponse(vu.corps);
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
    { tools: [{ type: "function", function: { name: "read_file" } }] },
    { tool_choice: "required" },
    { functions: [{ name: "read_file" }] },
    { response_format: { type: "json_schema", json_schema: {} } },
    { n: 2 },
    { messages: [{ role: "tool", content: "résultat" }, ...base.messages] },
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

test("reasoning_effort devient l'effort PinAI, et une température nulle vaut « par défaut »", async () => {
  const { vu, dependencies } = fixture(() => Response.json({ output_text: "Bonjour" }));
  const { POST } = chargerRoute(dependencies);
  const response = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }], reasoning_effort: "low", temperature: null, stream: null }));
  assert.equal(response.status, 200);
  assert.deepEqual(vu.corps, { input: [{ role: "user", content: "coucou" }], assistant_id: "bunny-1", effort: "low", stream: false });

  const refus = await POST(demande({ model: "bunny-1", messages: [{ role: "user", content: "coucou" }], reasoning_effort: "extreme" }));
  assert.equal(refus.status, 400);
  assert.equal((await refus.json()).error.param, "reasoning_effort");
});
