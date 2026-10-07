import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSystemPrompt } from "./prompt";

test("les garde-fous mémoire restent actifs avec un prompt personnalisé", () => {
  const prompt = buildSystemPrompt([], "Identité personnalisée", "Mémoire personnalisée");
  assert.match(prompt, /Identité personnalisée/);
  assert.match(prompt, /Mémoire personnalisée/);
  assert.match(prompt, /Ne crée pas de note par défaut/);
});

test("le modèle sait que PinAI génère des images, même avec une identité personnalisée", () => {
  assert.match(buildSystemPrompt([], "Identité personnalisée", "Mémoire"), /bouton « Image »/);
});
