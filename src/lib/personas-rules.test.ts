import assert from "node:assert/strict";
import test from "node:test";
import { choisirAssistant, type Candidat } from "./personas-rules";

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
