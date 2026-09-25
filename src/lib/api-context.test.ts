import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contexteTropLong,
  LIMITE_CONTEXTE,
  longueurDuContexte,
  MESSAGE_CONTEXTE_TROP_LONG,
} from "@/lib/api-context-rules";

test("les consignes comptent dans le même budget que la conversation", () => {
  assert.equal(longueurDuContexte({ input: "coucou" }), 6);
  assert.equal(longueurDuContexte({ instructions: "abc", input: "coucou" }), 9);
  assert.equal(
    longueurDuContexte({ instructions: "abc", input: [{ content: "co" }, { content: "ucou" }] }),
    9,
  );
  // Sans consigne, le budget ne change pas de valeur selon la forme reçue.
  assert.equal(longueurDuContexte({ instructions: null, input: "coucou" }), 6);
});

test("une consigne système de client agentique passe", () => {
  // Le cas qui a motivé la borne : un éditeur ouvre par plusieurs dizaines de
  // milliers de caractères d'outils et de conventions, et recevait un 400.
  const consigne = "x".repeat(60_000);
  assert.equal(contexteTropLong({ instructions: consigne, input: "coucou" }), false);
});

test("le budget refuse la somme, pas seulement chaque partie", () => {
  const moitie = "x".repeat(LIMITE_CONTEXTE / 2);
  assert.equal(contexteTropLong({ instructions: moitie, input: moitie }), false);
  assert.equal(contexteTropLong({ instructions: moitie, input: `${moitie}x` }), true);
  assert.equal(contexteTropLong({ input: "x".repeat(LIMITE_CONTEXTE + 1) }), true);
});

test("les outils et leurs appels entrent dans le même budget", () => {
  // Le modèle lit la déclaration : elle occupe son contexte comme le reste, et
  // chez un client agentique elle en fait souvent l'essentiel.
  const outils = [{ type: "function", function: { name: "lire", parameters: { type: "object" } } }];
  assert.equal(
    longueurDuContexte({ input: "coucou", tools: outils }),
    6 + JSON.stringify(outils).length,
  );
  // Un tour d'assistant sans texte pèse ses appels, pas zéro.
  assert.equal(
    longueurDuContexte({ input: [{ tool_calls: [{ function: { name: "lire", arguments: '{"a":1}' } }] }] }),
    "lire".length + '{"a":1}'.length,
  );
  assert.equal(longueurDuContexte({ input: [{ content: null }] }), 0);
});

test("le refus se lit en français, et dit quoi faire", () => {
  assert.match(MESSAGE_CONTEXTE_TROP_LONG, /Réduisez/);
  assert.match(MESSAGE_CONTEXTE_TROP_LONG, /400 000 caractères/);
});
