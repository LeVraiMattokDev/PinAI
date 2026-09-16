import assert from "node:assert/strict";
import test from "node:test";
import {
  choisirAssistant,
  identiteComposee,
  multiplicateur,
  niveauDeConsommation,
  type Candidat,
} from "./personas-rules";

const bunny: Candidat = { id: "bunny", isDefault: false, allowedPlanIds: [] };
const rabbit: Candidat = { id: "rabbit", isDefault: true, allowedPlanIds: [] };
const fast: Candidat = {
  id: "fast",
  isDefault: false,
  allowedPlanIds: ["pro"],
};

// L'ordre du tableau est celui du catalogue : `position` croissante.
const catalogue = [bunny, rabbit, fast];

test("le choix explicite de l'utilisateur l'emporte", () => {
  assert.equal(choisirAssistant(catalogue, "bunny", "pro", "rabbit")?.id, "bunny");
});

test("un choix que le forfait n'autorise pas est ignoré", () => {
  assert.equal(choisirAssistant(catalogue, "fast", "free", null)?.id, "rabbit");
});

test("le défaut du forfait passe avant le défaut de l'installation", () => {
  assert.equal(choisirAssistant(catalogue, null, "free", "bunny")?.id, "bunny");
});

test("la désignation par le forfait vaut autorisation", () => {
  // `fast` n'autorise que « pro », mais le forfait « free » l'a explicitement
  // désigné : c'est une étourderie de console, pas une interdiction.
  assert.equal(choisirAssistant(catalogue, null, "free", "fast")?.id, "fast");
});

test("un défaut de forfait pointant sur un assistant disparu ne casse rien", () => {
  assert.equal(
    choisirAssistant(catalogue, null, "free", "supprime")?.id,
    "rabbit"
  );
});

test("sans défaut de forfait, on prend celui de l'installation", () => {
  assert.equal(choisirAssistant(catalogue, null, "free", null)?.id, "rabbit");
});

test("le premier du catalogue ne sert que de dernier recours", () => {
  // La régression à empêcher : le navigateur ouvrait sur `catalogue[0]`,
  // c'est-à-dire sur l'ordre d'affichage, et le réglage « par défaut » de la
  // console n'agissait jamais.
  const sansDefaut = catalogue.map((p) => ({ ...p, isDefault: false }));
  assert.equal(choisirAssistant(catalogue, null, null, null)?.id, "rabbit");
  assert.equal(choisirAssistant(sansDefaut, null, null, null)?.id, "bunny");
});

test("un catalogue vide rend null plutôt qu'une erreur", () => {
  assert.equal(choisirAssistant([], null, "pro", "rabbit"), null);
});

test("aucun assistant autorisé rend null", () => {
  assert.equal(choisirAssistant([fast], null, "free", null), null);
});

test("les cinq crans de consommation séparent bien les assistants réels", () => {
  // Bunny 0,25 · Fast 0,5 · Rabbit 1,1 · Hare 7
  assert.equal(niveauDeConsommation(0.25), 1);
  assert.equal(niveauDeConsommation(0.5), 2);
  assert.equal(niveauDeConsommation(1.1), 3);
  assert.equal(niveauDeConsommation(7), 5);
});

test("un modèle encore plus gourmand ne déborde pas de l'échelle", () => {
  assert.equal(niveauDeConsommation(50), 5);
  assert.equal(niveauDeConsommation(0), 1);
});

test("le multiplicateur se lit par rapport au plus sobre", () => {
  assert.equal(multiplicateur(0.25, 0.25), "×1");
  assert.equal(multiplicateur(0.5, 0.25), "×2");
  assert.equal(multiplicateur(1.1, 0.25), "×4");
  assert.equal(multiplicateur(7, 0.25), "×28");
});

test("un catalogue vide ou incohérent ne casse pas l'affichage", () => {
  assert.equal(multiplicateur(1, 0), "—");
});

test("l'identité globale part toujours, même avec un prompt d'assistant", () => {
  const compose = identiteComposee("Tu es PinAI.", "Tu réponds en vers.");
  assert.ok(compose.startsWith("Tu es PinAI."));
  assert.ok(compose.includes("Tu réponds en vers."));
});

test("un assistant sans prompt propre n'ajoute rien", () => {
  assert.equal(identiteComposee("Tu es PinAI.", null), "Tu es PinAI.");
  assert.equal(identiteComposee("Tu es PinAI.", "   "), "Tu es PinAI.");
});

test("une identité globale vide laisse le prompt de l'assistant seul", () => {
  assert.equal(identiteComposee("", "Tu réponds en vers."), "Tu réponds en vers.");
});
