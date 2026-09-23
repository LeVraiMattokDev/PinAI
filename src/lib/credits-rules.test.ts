import assert from "node:assert/strict";
import test from "node:test";
import {
  doitRecharger,
  eurosParMillion,
  marge,
  montantOffert,
  payeParCredits,
  prixDeLAppel,
  regularisation,
  tarifePourLAPI,
} from "./credits-rules";

// 0,75 € et 3,00 € par million : le tarif d'exemple de Rabbit 1.
const ENTREE = 750_000;
const SORTIE = 3_000_000;

test("un appel est facturé à l'entrée et à la sortie séparément", () => {
  // 2 000 jetons lus, 300 écrits.
  assert.equal(prixDeLAppel(2_000, 300, ENTREE, SORTIE), 2_400);
});

test("la sortie pèse bien plus lourd que l'entrée", () => {
  const lecture = prixDeLAppel(1_000, 0, ENTREE, SORTIE);
  const ecriture = prixDeLAppel(0, 1_000, ENTREE, SORTIE);
  assert.equal(lecture, 750);
  assert.equal(ecriture, 3_000);
});

test("un appel sans jeton ne coûte rien", () => {
  assert.equal(prixDeLAppel(0, 0, ENTREE, SORTIE), 0);
});

test("des compteurs absurdes ne produisent pas un prix négatif", () => {
  assert.equal(prixDeLAppel(-5, -5, ENTREE, SORTIE), 0);
});

test("un assistant n'est proposé à l'API qu'avec ses deux prix", () => {
  assert.equal(tarifePourLAPI({ prixEntreeMicros: ENTREE, prixSortieMicros: SORTIE }), true);
  assert.equal(tarifePourLAPI({ prixEntreeMicros: 0, prixSortieMicros: 0 }), false);
});

test("un tarif à moitié réglé ne suffit pas", () => {
  // La sortie est la partie chère : la facturer à zéro par oubli de console
  // serait une perte silencieuse à chaque appel.
  assert.equal(tarifePourLAPI({ prixEntreeMicros: ENTREE, prixSortieMicros: 0 }), false);
  assert.equal(tarifePourLAPI({ prixEntreeMicros: 0, prixSortieMicros: SORTIE }), false);
});

test("une réservation plus haute que le coût réel rend l'écart", () => {
  // 1 024 jetons de sortie réservés, 200 produits : le compte retrouve la
  // différence au règlement.
  const reserve = prixDeLAppel(1_000, 1_024, ENTREE, SORTIE);
  const reel = prixDeLAppel(1_000, 200, ENTREE, SORTIE);
  assert.deepEqual(regularisation(reserve, reel), { rendu: reserve - reel, supplement: 0 });
  assert.deepEqual(regularisation(3_822, 1_350), { rendu: 2_472, supplement: 0 });
});

test("une entrée sous-estimée demande un supplément, jamais un rendu négatif", () => {
  assert.deepEqual(regularisation(1_000, 1_250), { rendu: 0, supplement: 250 });
  assert.deepEqual(regularisation(1_000, 1_000), { rendu: 0, supplement: 0 });
});

test("un appel sans usage rend toute la réservation", () => {
  assert.deepEqual(regularisation(4_000, 0), { rendu: 4_000, supplement: 0 });
  assert.deepEqual(regularisation(4_000, Number.NaN), { rendu: 4_000, supplement: 0 });
  assert.deepEqual(regularisation(Number.NaN, 500), { rendu: 0, supplement: 500 });
});

test("la marge convertit le coût en euros avant de soustraire", () => {
  // 2 400 µ€ facturés, 1 000 µ$ de coût réel : 2 400 − 920 = 1 480.
  assert.equal(marge(2_400, 1_000), 1_480);
});

test("un appel vendu sous son prix de revient rend une marge négative", () => {
  assert.equal(marge(500, 1_000), -420);
});

test("un tarif se lit en euros par million", () => {
  assert.equal(eurosParMillion(750_000), 0.75);
  assert.equal(eurosParMillion(3_000_000), 3);
  assert.equal(eurosParMillion(0), 0);
});

test("la recharge automatique demande un seuil et un montant", () => {
  assert.equal(doitRecharger(500, 1_000, 5_000), true);
  assert.equal(doitRecharger(1_500, 1_000, 5_000), false);
});

test("un seuil ou un montant absent désactive la recharge", () => {
  assert.equal(doitRecharger(0, 0, 5_000), false);
  assert.equal(doitRecharger(0, 1_000, 0), false);
});

test("les clés API et les intégrations se paient aux crédits", () => {
  assert.equal(payeParCredits("API"), true);
  assert.equal(payeParCredits("INTEGRATION"), true);
});

test("la connexion au compte PinAI reste couverte par l'abonnement", () => {
  assert.equal(payeParCredits("PINAI"), false);
  assert.equal(payeParCredits("PINCODE", "oauth"), false);
});

test("toutes les clés API utilisent les crédits indépendamment de leur provenance", () => {
  for (const source of ["API", "PINCODE", "PINAI", "INTEGRATION"]) {
    assert.equal(payeParCredits(source, "api-key"), true, source);
  }
  assert.equal(payeParCredits("INTEGRATION", "oauth"), true);
});

test("un compteur manquant ne produit jamais un prix NaN", () => {
  // NaN passerait le test « > 0 » en silence : le débit serait sauté et la
  // colonne recevrait NaN.
  const absent = undefined as unknown as number;
  assert.equal(prixDeLAppel(absent, absent, ENTREE, SORTIE), 0);
  assert.equal(prixDeLAppel(Number.NaN, 100, ENTREE, SORTIE), 300);
});

test("le montant offert se saisit avec un point ou une virgule", () => {
  assert.equal(montantOffert("0.10"), 100_000);
  assert.equal(montantOffert("0,10"), 100_000);
  assert.equal(montantOffert("5"), 5_000_000);
});

test("une saisie ratée ferme l'offre plutôt que de distribuer au hasard", () => {
  for (const brut of ["", "  ", "abc", "-1", "0", undefined]) {
    assert.equal(montantOffert(brut), 0, String(brut));
  }
});
