import assert from "node:assert/strict";
import test from "node:test";
import { mensualise, partSortie, rapporte, variation } from "./stats-rules";

test("une progression se lit en pourcentage arrondi", () => {
  assert.deepEqual(variation(120, 100), {
    actuel: 120,
    precedent: 100,
    pourcent: 20,
  });
  assert.equal(variation(80, 100).pourcent, -20);
});

test("partir de zéro ne donne pas un pourcentage mais rien du tout", () => {
  // Sinon la console afficherait « +∞ % » le premier mois, puis un chiffre
  // spectaculaire et sans signification les suivants.
  assert.equal(variation(12, 0).pourcent, null);
  assert.equal(variation(0, 0).pourcent, null);
});

const pro = {
  priceMonthlyCents: 2000,
  // 20 % de remise pour qui paie à l'année, déjà ramenée au mois.
  priceYearlyCents: 1600,
  stripePriceYearly: "price_annuel",
};

test("un abonnement annuel est compté à son prix mensualisé", () => {
  assert.equal(mensualise("price_annuel", pro), 1600);
});

test("un abonnement mensuel est compté au prix mensuel", () => {
  assert.equal(mensualise("price_mensuel", pro), 2000);
});

test("un forfait sans offre annuelle retombe sur le prix mensuel", () => {
  const sansAnnuel = { ...pro, priceYearlyCents: null };
  assert.equal(mensualise("price_annuel", sansAnnuel), 2000);
});

test("les statuts qui rapportent encore, et les autres", () => {
  for (const statut of ["active", "trialing", "past_due"]) {
    assert.equal(rapporte(statut), true, statut);
  }
  for (const statut of ["canceled", "incomplete", "unpaid", "paused"]) {
    assert.equal(rapporte(statut), false, statut);
  }
});

test("la part rédigée se lit en pourcentage du total", () => {
  assert.equal(partSortie(750, 250), 25);
  assert.equal(partSortie(500, 500), 50);
});

test("une installation neuve affiche 0 % et non une division par zéro", () => {
  assert.equal(partSortie(0, 0), 0);
});

test("du volume sans aucune entrée reste lisible", () => {
  assert.equal(partSortie(0, 400), 100);
});
