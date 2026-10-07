import assert from "node:assert/strict";
import { test } from "node:test";
import { choisirPassages, sourcesUniques, splitKnowledgeText } from "./team-knowledge-rules";

test("les connaissances sont découpées sans envoyer le document entier", () => {
  const text = Array.from({ length: 80 }, (_, index) => `Paragraphe ${index} sur l'architecture interne.`).join("\n\n");
  const chunks = splitKnowledgeText(text);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 1_200));
  assert.equal(chunks.join("").length >= text.length - 300, true);
});

test("une phrase banale ne tire aucun passage", () => {
  const statuts = [{ content: "Article 3. L'association ne poursuit pas de but lucratif. Les membres passent une assemblée." }];
  assert.deepEqual(choisirPassages("tu gères pas mal", statuts, 5), []);
  assert.deepEqual(choisirPassages("Merci !", statuts, 5), []);
});

test("une question sur le sujet retrouve son passage, par mots entiers", () => {
  const passages = [
    { content: "L'assemblée générale se réunit une fois par an pour voter les comptes." },
    { content: "Passeport et passage ne parlent pas d'assemblée." },
  ];
  const r = choisirPassages("Quand se réunit l'assemblée générale ?", passages, 5);
  assert.equal(r[0].passage, passages[0]);
  assert.equal(r.length, 1);
});

test("un document n'est cité qu'une fois par page", () => {
  const s = [
    { documentId: "a", page: null },
    { documentId: "a", page: null },
    { documentId: "a", page: 2 },
    { documentId: "b", page: null },
  ];
  assert.deepEqual(sourcesUniques(s), [s[0], s[2], s[3]]);
});
