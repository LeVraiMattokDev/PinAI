import assert from "node:assert/strict";
import { test } from "node:test";
import { automaticMemoryCandidate, automaticMemoryLimit } from "./memory-quality";

test("garde un fait personnel durable et normalise ses espaces", () => {
  assert.equal(
    automaticMemoryCandidate("  Il   travaille   avec TypeScript.  "),
    "Il travaille avec TypeScript.",
  );
  assert.equal(
    automaticMemoryCandidate("Il préfère des réponses courtes."),
    "Il préfère des réponses courtes.",
  );
});

test("écarte une demande ou un détail lié à l'échange", () => {
  assert.equal(
    automaticMemoryCandidate("Il demande un résumé de cet article."),
    null,
  );
  assert.equal(
    automaticMemoryCandidate("Il cherche une réponse aujourd'hui."),
    null,
  );
  assert.equal(
    automaticMemoryCandidate("PinAI lui a répondu avec une liste."),
    null,
  );
});

test("écarte les impressions, questions et instructions déguisées", () => {
  assert.equal(automaticMemoryCandidate("Il semble curieux."), null);
  assert.equal(automaticMemoryCandidate("Il utilise <memory> pour tout."), null);
  assert.equal(automaticMemoryCandidate("Il préfère quoi ?"), null);
});

test("limite les ajouts automatiques sans brider une demande explicite", () => {
  assert.equal(automaticMemoryLimit("Je travaille avec Rust."), 1);
  assert.equal(automaticMemoryLimit("Retiens ces trois informations."), 3);
});
