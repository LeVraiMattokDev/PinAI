import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accepteRepli,
  choixOutilPourClaude,
  conversationPourClaude,
  coutMicrosClaude,
  effortPourClaude,
  outilsPourClaude,
  raisonDArret,
  usageDepuisClaude,
} from "./anthropic-rules";

const usage = (u: Record<string, unknown>) => ({
  input_tokens: 0,
  output_tokens: 0,
  cache_creation_input_tokens: null,
  cache_read_input_tokens: null,
  ...u,
}) as unknown as Parameters<typeof coutMicrosClaude>[1];

test("les consignes système montent dans `system`, jamais dans l'historique", () => {
  const { system, messages } = conversationPourClaude([
    { role: "system", content: "Vous êtes Piney." },
    { role: "user", content: "Bonjour" },
    { role: "system", content: "Mémoire : aime le ski." },
  ]);
  assert.equal(system, "Vous êtes Piney.\n\nMémoire : aime le ski.");
  assert.deepEqual(messages, [{ role: "user", content: [{ type: "text", text: "Bonjour" }] }]);
});

test("un historique tronqué qui s'ouvre sur l'assistant reçoit un tour utilisateur", () => {
  const { messages } = conversationPourClaude([
    { role: "assistant", content: "Voici la suite." },
    { role: "user", content: "Merci" },
  ]);
  assert.equal(messages[0].role, "user");
  assert.equal(messages[1].role, "assistant");
});

test("les appels d'outils et tous leurs résultats se recousent en tours Claude", () => {
  const { messages } = conversationPourClaude([
    { role: "user", content: "Quel temps à Sion et à Brigue ?" },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        { id: "a", type: "function", function: { name: "meteo", arguments: '{"ville":"Sion"}' } },
        { id: "b", type: "function", function: { name: "meteo", arguments: "pas du json" } },
      ],
    },
    { role: "tool", tool_call_id: "a", content: "12 °C" },
    { role: "tool", tool_call_id: "b", content: "9 °C" },
  ]);
  assert.equal(messages.length, 3);
  assert.deepEqual(messages[1].content, [
    { type: "tool_use", id: "a", name: "meteo", input: { ville: "Sion" } },
    { type: "tool_use", id: "b", name: "meteo", input: {} },
  ]);
  // Une seule salve, un seul message : sinon le modèle cesse d'appeler en parallèle.
  assert.equal(messages[2].role, "user");
  assert.deepEqual(messages[2].content, [
    { type: "tool_result", tool_use_id: "a", content: "12 °C" },
    { type: "tool_result", tool_use_id: "b", content: "9 °C" },
  ]);
});

test("les images en data URL passent en base64, l'AVIF devient une mention", () => {
  const { messages } = conversationPourClaude([
    {
      role: "user",
      content: [
        { type: "text", text: "Et celles-ci ?" },
        { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
        { type: "image_url", image_url: { url: "data:image/avif;base64,BBBB" } },
        { type: "image_url", image_url: { url: "https://exemple.ch/a.jpg" } },
      ],
    },
  ]);
  const blocs = messages[0].content as { type: string; source?: unknown }[];
  assert.deepEqual(blocs[1], { type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } });
  assert.equal(blocs[2].type, "text");
  assert.deepEqual(blocs[3], { type: "image", source: { type: "url", url: "https://exemple.ch/a.jpg" } });
});

test("un texte vide n'est jamais envoyé, l'API le refuserait", () => {
  const { messages } = conversationPourClaude([
    { role: "user", content: "Salut" },
    { role: "assistant", content: "" },
    { role: "user", content: "Tu es là ?" },
  ]);
  assert.equal(messages.length, 1);
  assert.equal((messages[0].content as unknown[]).length, 2);
});

test("les outils OpenAI deviennent des outils Claude, schéma compris", () => {
  const outils = outilsPourClaude([
    { type: "function", function: { name: "lire", description: "Lit un fichier", parameters: { type: "object", properties: { chemin: { type: "string" } } } } },
    { type: "function", function: { name: "nu" } },
  ]);
  assert.deepEqual(outils[0], { name: "lire", description: "Lit un fichier", input_schema: { type: "object", properties: { chemin: { type: "string" } } } });
  assert.deepEqual(outils[1], { name: "nu", input_schema: { type: "object", properties: {} } });
});

test("tool_choice ne force jamais d'outil, les modèles récents le refusent", () => {
  assert.equal(choixOutilPourClaude(undefined, undefined), undefined);
  assert.deepEqual(choixOutilPourClaude("none", undefined), { type: "none" });
  assert.deepEqual(choixOutilPourClaude("required", undefined), { type: "auto" });
  assert.deepEqual(choixOutilPourClaude({ type: "function", function: { name: "x" } }, undefined), { type: "auto" });
  assert.deepEqual(choixOutilPourClaude(undefined, false), { type: "auto", disable_parallel_tool_use: true });
});

test("raisons d'arrêt et effort dans le vocabulaire commun", () => {
  assert.equal(raisonDArret("end_turn"), "stop");
  assert.equal(raisonDArret("max_tokens"), "length");
  assert.equal(raisonDArret("tool_use"), "tool_calls");
  assert.equal(raisonDArret("refusal"), "content_filter");
  assert.equal(raisonDArret(null), null);
  assert.equal(effortPourClaude("minimal"), "low");
  assert.equal(effortPourClaude("high"), "high");
  assert.equal(effortPourClaude(null), null);
});

test("le repli serveur n'est demandé qu'aux modèles qui l'acceptent", () => {
  assert.equal(accepteRepli("claude-opus-5-5"), true);
  assert.equal(accepteRepli("claude-sonnet-5-5"), true);
  assert.equal(accepteRepli("claude-haiku-5-5"), false);
  assert.equal(accepteRepli("claude-opus-4-8"), false);
});

test("le coût suit le barème public, cache compris", () => {
  // Opus 5.5 : 4 $ / 20 $ le million, écriture 1,25 ×, lecture 0,20 $.
  assert.equal(
    coutMicrosClaude("claude-opus-5-5", usage({
      input_tokens: 1_000,
      output_tokens: 500,
      cache_creation_input_tokens: 2_000,
      cache_read_input_tokens: 10_000,
    })),
    1_000 * 4 + 2_000 * 5 + 10_000 * 0.2 + 500 * 20,
  );
  assert.equal(coutMicrosClaude("claude-modele-inconnu", usage({ input_tokens: 10 })), null);
});

test("un repli se facture tentative par tentative, chacune à son modèle", () => {
  const cout = coutMicrosClaude("claude-opus-5-5", usage({
    input_tokens: 100,
    output_tokens: 50,
    iterations: [
      { type: "message", model: null, input_tokens: 100, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      { type: "fallback_message", model: "claude-opus-4-8", input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    ],
  }));
  assert.equal(cout, 100 * 4 + 10 * 20 + 100 * 5 + 50 * 25);
});

test("Haiku 5.5 change de tarif au-delà de cent mille jetons d'entrée", () => {
  assert.equal(coutMicrosClaude("claude-haiku-5-5", usage({ input_tokens: 10_000, output_tokens: 1_000 })), 1_000 + 500);
  assert.equal(coutMicrosClaude("claude-haiku-5-5", usage({ input_tokens: 200_000, output_tokens: 1_000 })), 100_000 + 2_500);
});

test("l'usage commun compte le cache dans l'entrée", () => {
  const u = usageDepuisClaude("claude-sonnet-5-5", usage({ input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 90 }));
  assert.equal(u.promptTokens, 100);
  assert.equal(u.totalTokens, 105);
  assert.equal(u.estimated, false);
  assert.equal(u.coutMicros, Math.round(10 * 2 + 90 * 0.2 + 5 * 10));
});
