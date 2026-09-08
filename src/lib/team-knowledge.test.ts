import assert from "node:assert/strict";
import { test } from "node:test";
import { splitKnowledgeText } from "./team-knowledge-rules";

test("les connaissances sont découpées sans envoyer le document entier", () => {
  const text = Array.from({ length: 80 }, (_, index) => `Paragraphe ${index} sur l'architecture interne.`).join("\n\n");
  const chunks = splitKnowledgeText(text);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 1_200));
  assert.equal(chunks.join("").length >= text.length - 300, true);
});
