import assert from "node:assert/strict";
import { test } from "node:test";
import { EFFORTS, LIBELLES_EFFORT, effortDemande, estEffort } from "./effort";

test("un effort choisi est transmis tel quel au fournisseur", () => {
  assert.equal(effortDemande("minimal"), "minimal");
  assert.equal(effortDemande("low"), "low");
  assert.equal(effortDemande("high"), "high");
});

test("auto ne transmet rien, et laisse le fournisseur decider", () => {
  // C'est le comportement d'avant ce reglage : on n'envoie pas le champ.
  assert.equal(effortDemande("auto"), null);
});

test("une valeur inconnue vaut auto plutot qu'un appel refuse", () => {
  for (const mauvaise of ["", "eleve", "LOW", null, undefined, 3]) {
    assert.equal(effortDemande(mauvaise), null, `valeur ${String(mauvaise)}`);
    assert.equal(estEffort(mauvaise), false, `valeur ${String(mauvaise)}`);
  }
});

test("chaque effort a son libelle dans la console", () => {
  for (const e of EFFORTS) {
    assert.ok(LIBELLES_EFFORT[e], `libelle manquant pour ${e}`);
  }
});

test("auto vient en tete : c'est la valeur neutre du champ", () => {
  assert.equal(EFFORTS[0], "auto");
});
