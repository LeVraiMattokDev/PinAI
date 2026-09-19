import assert from "node:assert/strict";
import test from "node:test";
import {
  budgetDuCycle,
  coutDeLAppel,
  coutEstimeDeLAppel,
  coutModelise,
  dollarsDepuisMicros,
  microsDepuisCentimes,
  microsDepuisDollars,
  peutPayer,
  pourcentageDuBudget,
  SEMAINES_PAR_MOIS,
  sortiePourBudget,
} from "./budget-rules";

test("un budget mensuel en centimes rend un budget de cycle en micro-dollars", () => {
  // 1 402 centimes par mois, soit $14,02 — le budget de Pro à 30 % de marge.
  assert.equal(budgetDuCycle(1_402), 3_224_312);
});

test("l'année distribue douze budgets mensuels, pas treize", () => {
  const centimes = 1_200;
  const mensuelMicros = centimes * 10_000;
  const annuelMicros = budgetDuCycle(centimes) * (365.25 / 7);
  assert.ok(
    Math.abs(annuelMicros / mensuelMicros - 12) < 0.001,
    `${annuelMicros / mensuelMicros}`
  );
  // Diviser par 4 donnerait 13,04 budgets par an : ces 8,7 % sont la raison
  // d'être de SEMAINES_PAR_MOIS.
  const naif = (mensuelMicros / 4) * (365.25 / 7);
  assert.ok(Math.abs(naif / mensuelMicros - 13.04) < 0.01);
});

test("un budget nul reste illimité", () => {
  assert.equal(budgetDuCycle(0), 0);
  // Un budget négatif ne doit pas se traduire par un plafond négatif, qui
  // bloquerait le compte dès le premier message.
  assert.equal(budgetDuCycle(-5), 0);
});

test("100 % ne ferme l'accès qu'après épuisement réel du budget", () => {
  assert.equal(pourcentageDuBudget(99_500, 100_000), 99);
  assert.equal(pourcentageDuBudget(99_999, 100_000), 99);
  assert.equal(pourcentageDuBudget(100_000, 100_000), 100);
  assert.equal(pourcentageDuBudget(110_000, 100_000), 100);
  assert.equal(pourcentageDuBudget(42_400, 100_000), 42);
  assert.equal(pourcentageDuBudget(-10_000, 100_000), 0);
  assert.equal(pourcentageDuBudget(100_000, 0), 0);
});

test("SEMAINES_PAR_MOIS vaut bien 4,348 et non 4", () => {
  assert.ok(Math.abs(SEMAINES_PAR_MOIS - 4.348) < 0.001);
});

test("le coût du fournisseur passe des dollars aux micro-dollars", () => {
  assert.equal(microsDepuisDollars(0.00096), 960);
  assert.equal(microsDepuisDollars(1), 1_000_000);
});

test("un coût absent ou absurde ne devient jamais négatif", () => {
  assert.equal(microsDepuisDollars(0), 0);
  assert.equal(microsDepuisDollars(-1), 0);
  assert.equal(microsDepuisDollars(Number.NaN), 0);
});

test("le repli modélise à partir des jetons facturés", () => {
  // Un million de jetons facturés au prix de référence.
  assert.equal(coutModelise(1_000_000), 300_000);
  assert.equal(coutModelise(0), 0);
});

test("un coût mesuré l'emporte sur le modèle", () => {
  assert.deepEqual(coutDeLAppel(1_234, 5_000), { micros: 1_234, mesure: true });
});

test("sans coût du fournisseur, on modélise et on le dit", () => {
  assert.deepEqual(coutDeLAppel(null, 1_000_000), {
    micros: 300_000,
    mesure: false,
  });
});

test("un coût nul est traité comme une absence, pas comme un cadeau", () => {
  // Une réponse servie par un cache intermédiaire peut revenir à zéro. La
  // compter telle quelle offrirait le quota.
  assert.deepEqual(coutDeLAppel(0, 1_000_000), {
    micros: 300_000,
    mesure: false,
  });
});

test("les corrections de la console se saisissent en centimes", () => {
  assert.equal(microsDepuisCentimes(50), 500_000);
  assert.equal(microsDepuisCentimes(-50), -500_000);
});

test("l'affichage admin retombe sur des dollars au centime", () => {
  assert.equal(dollarsDepuisMicros(3_224_312), 3.22);
  // Le budget d'un cycle Pro : trois dollars et vingt-deux cents par semaine.
  // Un message ordinaire vaut un dixième de centime : il disparaît à cette
  // précision, et c'est bien pour cela que le stockage est en micro-dollars.
  assert.equal(dollarsDepuisMicros(960), 0);
});

test("le coût estimé compte la sortie maximale, pas la sortie probable", () => {
  // 20 000 jetons d'entrée, 8 192 de sortie autorisée, coefficient 1.
  assert.equal(coutEstimeDeLAppel(20_000, 8_192, 1), 8_458);
  // Un assistant deux fois plus cher coûte deux fois plus.
  assert.equal(coutEstimeDeLAppel(20_000, 8_192, 2), 16_915);
});

test("un appel qui tient dans le reste est autorisé", () => {
  assert.equal(peutPayer(200_000, 300_000, 50_000), true);
  // Pile à la limite : autorisé, le budget est fait pour être dépensé.
  assert.equal(peutPayer(250_000, 300_000, 50_000), true);
});

test("un appel qui dépasserait le cycle est refusé avant d'être lancé", () => {
  // Le cas observé : 99 % consommés, et un tour d'agent qui coûterait bien
  // plus que le 1 % restant.
  assert.equal(peutPayer(297_000, 300_000, 15_600), false);
});

test("un budget illimité laisse tout passer", () => {
  assert.equal(peutPayer(999_999_999, 0, 999_999), true);
});

test("Hare peut encore répondre brièvement quand sa sortie maximale ne tient plus", () => {
  const entree = 1_000;
  const coefficient = 7;
  const utilise = 295_000;
  const limite = 300_000;
  assert.equal(peutPayer(utilise, limite, coutEstimeDeLAppel(entree, 8_192, coefficient)), false);
  const sortie = sortiePourBudget(entree, 8_192, coefficient, utilise, limite);
  assert.ok(sortie >= 64 && sortie < 8_192);
  assert.equal(peutPayer(utilise, limite, coutEstimeDeLAppel(entree, sortie, coefficient)), true);
  assert.equal(peutPayer(utilise, limite, coutEstimeDeLAppel(entree, sortie + 1, coefficient)), false);
});

test("la sortie respecte la demande, l'illimité et le minimum utile", () => {
  assert.equal(sortiePourBudget(100, 512, 7, 0, 300_000), 512);
  assert.equal(sortiePourBudget(100_000, 8_192, 7, 999_999, 0), 8_192);
  assert.equal(sortiePourBudget(1_000, 8_192, 7, 299_000, 300_000), 0);
  assert.equal(sortiePourBudget(0, 64, 1, 0, 19), 64);
  assert.equal(sortiePourBudget(0, 64, 1, 0, 18), 0);
});
