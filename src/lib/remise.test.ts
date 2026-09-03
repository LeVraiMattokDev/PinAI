import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REMISE_MAX,
  REMISE_VALIDITE_MOIS,
  droitOuvert,
  finValidite,
  prixRemise,
  remiseEtudianteApplicable,
  remiseValide,
} from "./remise";

test("une remise de 30 % retire bien 30 %", () => {
  assert.equal(prixRemise(1200, 30), 840);
  assert.equal(prixRemise(3400, 30), 2380);
  assert.equal(prixRemise(0, 30), 0);
});

test("le calcul reste en centimes, sans passer par les francs", () => {
  // 12 × 0,7 vaut 8,399999999999999 en flottant : arrondi a l'euro pres, le
  // prix affiche ne serait pas celui facture.
  assert.equal(prixRemise(1200, 30), 840);
  assert.equal(Number.isInteger(prixRemise(999, 30)), true);
});

test("l'arrondi va au plus proche, comme celui de Stripe", () => {
  // 999 × 0,7 = 699,3 → 699. 995 × 0,7 = 696,5 → 697.
  assert.equal(prixRemise(999, 30), 699);
  assert.equal(prixRemise(995, 30), 697);
});

test("une remise hors bornes laisse le prix intact", () => {
  for (const mauvaise of [0, -10, 91, 200, Number.NaN, Infinity]) {
    assert.equal(prixRemise(1200, mauvaise), 1200, `remise ${mauvaise}`);
    assert.equal(remiseValide(mauvaise), false, `remise ${mauvaise}`);
  }
});

test("les bornes acceptees encadrent ce qu'on peut offrir", () => {
  assert.equal(remiseValide(1), true);
  assert.equal(remiseValide(30), true);
  assert.equal(remiseValide(REMISE_MAX), true);
  assert.equal(remiseValide(REMISE_MAX + 1), false);
});

test("une remise de 100 % serait la gratuite, pas une remise", () => {
  // Stripe accepterait, et l'abonnement partirait a zero franc sans que
  // personne ne l'ait voulu.
  assert.equal(remiseValide(100), false);
  assert.equal(prixRemise(1200, 100), 1200);
});

// ─── Les bornes de l'offre étudiante ───────────────────────────────────────

const souscription = (extra: Partial<Parameters<typeof remiseEtudianteApplicable>[0]> = {}) =>
  remiseEtudianteApplicable({
    etudiant: true,
    eligible: true,
    annuel: false,
    ...extra,
  });

test("la remise etudiante vaut sur un forfait ouvert, au mois", () => {
  assert.equal(souscription(), true);
});

test("un forfait ferme a l'offre ne la porte pas", () => {
  // Personne n'etudie en payant le palier le plus cher, et c'est la que la
  // remise coute le plus en valeur absolue.
  assert.equal(souscription({ eligible: false }), false);
});

test("etudiant et annuel ne se cumulent pas", () => {
  // Le tarif annuel est deja une remise : les additionner passerait sous la
  // moitie du plein tarif.
  assert.equal(souscription({ annuel: true }), false);
  assert.equal(souscription({ annuel: true, etudiant: false }), false);
});

test("sans demande acceptee, rien ne s'applique", () => {
  assert.equal(souscription({ etudiant: false }), false);
});

test("le droit court douze mois, puis s'eteint", () => {
  const decision = new Date("2026-09-03T10:00:00Z");
  const fin = finValidite(decision);

  assert.equal(REMISE_VALIDITE_MOIS, 12);
  assert.equal(fin.getFullYear(), decision.getFullYear() + 1);
  assert.equal(fin.getMonth(), decision.getMonth());
  assert.equal(droitOuvert(fin, decision), true);
  assert.equal(droitOuvert(fin, new Date("2027-09-02T10:00:00Z")), true);
  assert.equal(droitOuvert(fin, new Date("2027-09-04T10:00:00Z")), false);
});

test("une echeance absente ne revoque personne", () => {
  // Les decisions prises avant qu'on borne l'offre : la reprise de donnees
  // leur a pose une echeance, ce repli n'est la que par prudence.
  assert.equal(droitOuvert(null), true);
});
