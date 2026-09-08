import assert from "node:assert/strict";
import { test } from "node:test";
import { bearerKey, hashSecret, validScopes } from "./api-key-rules";

test("une clé API est lue uniquement depuis l'en-tête Bearer", () => {
  assert.equal(bearerKey(new Request("https://pinai.test")), null);
  assert.equal(bearerKey(new Request("https://pinai.test", { headers: { Authorization: "Bearer pinai_example" } })), "pinai_example");
});

test("l'empreinte d'une clé est déterministe et ne contient pas sa valeur", () => {
  const key = "pinai_secret_do_not_store";
  const digest = hashSecret(key);
  assert.equal(digest, hashSecret(key));
  assert.equal(digest.includes(key), false);
});

test("les scopes inconnus sont refusés", () => {
  assert.equal(validScopes(["ai.generate", "team.read"]), true);
  assert.equal(validScopes(["ai.generate", "admin.everything"]), false);
});
