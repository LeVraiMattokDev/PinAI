import assert from "node:assert/strict";
import test from "node:test";
import {
  choisirAssistant,
  designe,
  identiteComposee,
  multiplicateur,
  niveauDeConsommation,
  type Candidat,
} from "./personas-rules";

const bunny: Candidat = { id: "bunny", slug: "bunny-1", isDefault: false, allowedPlanIds: [] };
const rabbit: Candidat = { id: "rabbit", slug: "rabbit-1", isDefault: true, allowedPlanIds: [] };
const fast: Candidat = {
  id: "fast",
  slug: "rabbit-1-fast",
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

test("deux identités ne partent jamais ensemble", () => {
  // Les prompts d'assistant sont des copies de l'identité où le nom a été
  // substitué. Envoyer les deux ferait partir « tu t'appelles PinAI » juste
  // avant « tu t'appelles Bunny 1 », et le modèle choisirait.
  const compose = identiteComposee(
    "Tu t'appelles PinAI. C'est ton seul nom.",
    "Tu t'appelles Bunny 1. C'est ton seul nom.",
    "Édité par PinStudio.",
  );
  assert.ok(!compose.includes("PinAI"));
  assert.ok(compose.startsWith("Tu t'appelles Bunny 1."));
});

test("les règles invariables repartent avec le prompt de l'assistant", () => {
  // C'est tout l'intérêt : un assistant créé plus tard avec un prompt bâclé
  // garde l'éditeur et les deux silences, sans qu'on lui impose un nom.
  const compose = identiteComposee("Identité générale.", "Tu es un pirate.", "Édité par PinStudio.");
  assert.ok(compose.includes("Tu es un pirate."));
  assert.ok(compose.includes("Édité par PinStudio."));
});

test("sans prompt propre, l'identité générale suffit et ne se répète pas", () => {
  // Elle porte déjà ces règles : les rajouter ne ferait que du bruit.
  const compose = identiteComposee("Identité générale.", null, "Édité par PinStudio.");
  assert.equal(compose, "Identité générale.");
  assert.equal(identiteComposee("Identité générale.", "   ", "Édité par PinStudio."), "Identité générale.");
});

test("un assistant se désigne par son slug ou par son identifiant interne", () => {
  assert.equal(designe(bunny, "bunny-1"), true);
  assert.equal(designe(bunny, "bunny"), true);
});

test("le slug se compare sans tenir compte de la casse", () => {
  // Quelqu'un qui recopie « Bunny-1 » depuis une documentation doit être
  // compris plutôt que renvoyé vers une erreur.
  assert.equal(designe(bunny, "Bunny-1"), true);
  assert.equal(designe(bunny, "  bunny-1  "), true);
});

test("un nom qui ne désigne personne ne désigne personne", () => {
  assert.equal(designe(bunny, "rabbit-1"), false);
  assert.equal(designe(bunny, ""), false);
  assert.equal(designe(bunny, "   "), false);
});

test("le slug d'un assistant ne se confond pas avec celui d'un autre", () => {
  // « rabbit-1 » et « rabbit-1-fast » se ressemblent : la comparaison est
  // exacte, jamais un préfixe.
  assert.equal(designe(rabbit, "rabbit-1-fast"), false);
  assert.equal(designe(fast, "rabbit-1"), false);
});
