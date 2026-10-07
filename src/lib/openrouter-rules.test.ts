import assert from "node:assert/strict";
import { test } from "node:test";
import { fournisseursZdr, preferencesFournisseur } from "./openrouter-rules";

test("chaque requête exige un fournisseur qui ne garde rien", () => {
  assert.deepEqual(preferencesFournisseur(null), { data_collection: "deny", zdr: true });
  // Un fournisseur imposé par l'assistant ne lève pas l'exigence.
  assert.deepEqual(preferencesFournisseur("deepinfra"), {
    only: ["deepinfra"],
    allow_fallbacks: false,
    data_collection: "deny",
    zdr: true,
  });
});

const ENDPOINTS = [
  { model_id: "z-ai/glm-5.3-flash", provider_name: "DeepInfra", tag: "deepinfra/fp8" },
  { model_id: "z-ai/glm-5.3-flash", provider_name: "Together", tag: "together" },
  { model_id: "z-ai/glm-5.3-flash", provider_name: "Together", tag: "together" },
];

test("un modèle sans endpoint zéro conservation n'a aucun fournisseur", () => {
  assert.deepEqual(fournisseursZdr("z-ai/glm-5.3-flash", null, ENDPOINTS), ["DeepInfra", "Together"]);
  assert.deepEqual(fournisseursZdr("openai/gpt-x", null, ENDPOINTS), []);
});

test("un fournisseur imposé doit lui-même être zéro conservation", () => {
  assert.deepEqual(fournisseursZdr("z-ai/glm-5.3-flash", "deepinfra", ENDPOINTS), ["DeepInfra"]);
  assert.deepEqual(fournisseursZdr("z-ai/glm-5.3-flash", "fireworks", ENDPOINTS), []);
});
