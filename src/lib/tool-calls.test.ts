import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appelsAssembles,
  appelsDuMessage,
  fusionnerFragments,
  raisonDArret,
  type AppelPartiel,
} from "@/lib/tool-calls-rules";

const identifiant = (position: number) => `call_genere_${position}`;

/** Les fragments tels qu'un fournisseur les envoie, un par événement SSE. */
function recoller(...evenements: Parameters<typeof fusionnerFragments>[1][]) {
  return evenements.reduce<AppelPartiel[]>((partiels, fragments) => fusionnerFragments(partiels, fragments), []);
}

test("un appel arrivé en morceaux se recolle par son index", () => {
  const partiels = recoller(
    [{ index: 0, id: "call_1", type: "function", function: { name: "lire_fichier", arguments: "" } }],
    [{ index: 0, function: { arguments: '{"chemin"' } }],
    [{ index: 0, function: { arguments: ': "src/index.ts"}' } }],
  );
  assert.deepEqual(appelsAssembles(partiels, identifiant), [
    { id: "call_1", type: "function", function: { name: "lire_fichier", arguments: '{"chemin": "src/index.ts"}' } },
  ]);
});

test("deux appels simultanés ne mélangent pas leurs arguments", () => {
  const partiels = recoller(
    [
      { index: 0, id: "call_1", function: { name: "lire", arguments: '{"a":' } },
      { index: 1, id: "call_2", function: { name: "ecrire", arguments: '{"b":' } },
    ],
    [{ index: 1, function: { arguments: "2}" } }],
    [{ index: 0, function: { arguments: "1}" } }],
  );
  assert.deepEqual(appelsAssembles(partiels, identifiant).map((a) => [a.id, a.function.arguments]), [
    ["call_1", '{"a":1}'],
    ["call_2", '{"b":2}'],
  ]);
});

test("un fragment sans index prolonge le dernier appel ouvert", () => {
  // Le cas des fournisseurs qui n'envoient jamais qu'un appel à la fois.
  const partiels = recoller(
    [{ id: "call_1", function: { name: "lire", arguments: "{" } }],
    [{ function: { arguments: "}" } }],
  );
  assert.deepEqual(appelsAssembles(partiels, identifiant), [
    { id: "call_1", type: "function", function: { name: "lire", arguments: "{}" } },
  ]);
});

test("un nom répété à chaque fragment ne se dédouble pas", () => {
  const partiels = recoller(
    [{ index: 0, id: "call_1", function: { name: "lire", arguments: "" } }],
    [{ index: 0, function: { name: "lire", arguments: "{}" } }],
  );
  assert.equal(appelsAssembles(partiels, identifiant)[0].function.name, "lire");
});

test("ce qui n'est pas un appel n'en devient pas un", () => {
  // Un index ouvert puis jamais nommé : le transmettre ferait échouer le client
  // sur un outil anonyme.
  assert.deepEqual(appelsAssembles(recoller([{ index: 0, function: { arguments: "{}" } }]), identifiant), []);
  assert.deepEqual(appelsAssembles([], identifiant), []);
  assert.deepEqual(fusionnerFragments([], null), []);
  assert.deepEqual(fusionnerFragments([], []), []);
});

test("un appel sans identifiant ni arguments reste exécutable", () => {
  const appels = appelsAssembles(recoller([{ index: 0, function: { name: "heure" } }]), identifiant);
  assert.equal(appels[0].id, "call_genere_0");
  // Tout client passe les arguments à JSON.parse : « » n'y survivrait pas.
  assert.equal(appels[0].function.arguments, "{}");
});

test("une réponse complète se normalise comme un flux", () => {
  assert.deepEqual(
    appelsDuMessage([{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"a":1}' } }], identifiant),
    [{ id: "call_1", type: "function", function: { name: "lire", arguments: '{"a":1}' } }],
  );
  assert.deepEqual(appelsDuMessage(null, identifiant), []);
  assert.deepEqual(appelsDuMessage(undefined, identifiant), []);
  assert.deepEqual(appelsDuMessage([], identifiant), []);
});

test("des appels imposent tool_calls, quoi qu'annonce le fournisseur", () => {
  const appels = appelsDuMessage([{ id: "call_1", function: { name: "lire" } }], identifiant);
  // Plusieurs fournisseurs répondent « stop » en appelant un outil ; le client
  // s'arrêterait alors sur une réponse vide au lieu d'exécuter l'appel.
  assert.equal(raisonDArret("stop", appels), "tool_calls");
  assert.equal(raisonDArret("tool_calls", appels), "tool_calls");
  assert.equal(raisonDArret("length", []), "length");
  assert.equal(raisonDArret(null, []), "stop");
});
