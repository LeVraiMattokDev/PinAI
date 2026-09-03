import assert from "node:assert/strict";
import { test } from "node:test";
import { REMISE_MAX, prixRemise, remiseValide } from "./remise";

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
