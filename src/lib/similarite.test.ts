import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SEUIL_DOUBLON,
  SEUIL_OUBLI,
  estDoublon,
  normaliser,
  recouvrement,
} from "./similarite";

test("la normalisation efface accents, casse et ponctuation", () => {
  assert.equal(normaliser("Élève, à Sion !"), "eleve a sion");
  assert.equal(normaliser("  deux   espaces  "), "deux espaces");
  // L'apostrophe sépare deux mots ; sans cela « lutilisateur » ne
  // ressemblerait plus à « utilisateur ».
  assert.equal(normaliser("l'utilisateur"), "l utilisateur");
});

test("une note identique se reconnaît malgré la mise en forme", () => {
  assert.equal(recouvrement("Il habite à Sion.", "il habite a sion"), 1);
});

test("le recouvrement ne compte que les mots porteurs", () => {
  // « travaille » et « Genève » sur deux mots retenus : la moitié.
  assert.equal(
    recouvrement("Il travaille à Genève", "Il travaille à Sion"),
    0.5
  );
  assert.equal(recouvrement("Il a un chat", "Il a un chien"), 0);
});

test("deux notes sans rapport restent sous le seuil d'oubli", () => {
  const score = recouvrement(
    "Il est graphiste indépendant",
    "Sa fille s'appelle Louise"
  );
  assert.ok(score < SEUIL_OUBLI, `score inattendu : ${score}`);
});

test("une demande d'oubli reformulée reste au-dessus du seuil", () => {
  const score = recouvrement(
    "il travaille comme graphiste independant",
    "Il travaille comme graphiste indépendant à Sion."
  );
  assert.ok(score >= SEUIL_OUBLI, `score inattendu : ${score}`);
});

test("la mesure n'est pas symétrique, et c'est voulu", () => {
  // La note est plus longue que la demande : tous les mots de la demande s'y
  // retrouvent, l'inverse est faux. C'est la demande qui pose la question.
  const demande = "graphiste independant";
  const note = "Il travaille comme graphiste indépendant depuis 2019.";
  assert.equal(recouvrement(demande, note), 1);
  assert.ok(recouvrement(note, demande) < 1);
});

test("une reformulation n'est pas retenue deux fois", () => {
  const existantes = ["Il s'appelle Mathys et vit en Valais."];
  assert.equal(estDoublon("Il s'appelle Mathys, il vit en Valais", existantes), true);
  assert.equal(estDoublon("Il préfère travailler le matin", existantes), false);
});

test("une précision d'un fait déjà stocké ne crée pas une seconde note", () => {
  assert.equal(
    estDoublon("Il préfère le chocolat noir.", ["Il préfère le chocolat."]),
    true,
  );
});

test("une note vide est traitée comme un doublon, donc écartée", () => {
  assert.equal(estDoublon("   ", ["quelque chose"]), true);
  assert.equal(estDoublon("!!!", []), true);
});

test("les seuils gardent l'ordre qui leur donne un sens", () => {
  // Effacer demande moins de certitude qu'écarter : l'inverse ferait qu'une
  // note jugée redondante ne pourrait pas être oubliée par son propre texte.
  assert.ok(SEUIL_OUBLI < SEUIL_DOUBLON);
});
