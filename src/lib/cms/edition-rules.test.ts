import assert from "node:assert/strict";
import { test } from "node:test";
import { champEditable, estEditable, partieEditable } from "./edition-rules";

test("les pages du site ne sont plus éditables", () => {
  for (const cle of ["landing", "produit", "site", "legal", "changelog", "contact"]) {
    assert.equal(estEditable(cle), false);
  }
});

test("les e-mails, le modèle et l'offre restent éditables en entier", () => {
  assert.equal(champEditable("emails", "nimporte"), true);
  assert.equal(champEditable("model", "identity"), true);
  assert.equal(champEditable("console", "offreActive"), true);
});

test("des tarifs, seule la remise étudiante reste un réglage", () => {
  assert.deepEqual(
    partieEditable("tarifs", { title: "Tarifs", etudiantActif: false, etudiantRemise: "20" }),
    { etudiantActif: false, etudiantRemise: "20" }
  );
});

test("un document verrouillé resté en base ne recouvre plus rien", () => {
  assert.deepEqual(partieEditable("landing", { title: "Ancien titre" }), {});
});
