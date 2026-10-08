import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice, nombre } from "./format";

test("les milliers sont séparés par une espace fine insécable", () => {
  assert.equal(nombre(94416), "94 416");
  assert.equal(nombre(2812488), "2 812 488");
  assert.equal(nombre(1000), "1 000");
});

test("en deçà de mille, rien n'est séparé", () => {
  assert.equal(nombre(0), "0");
  assert.equal(nombre(7), "7");
  assert.equal(nombre(999), "999");
});

test("le signe et les décimales survivent au groupement", () => {
  assert.equal(nombre(-12345), "-12 345");
  assert.equal(nombre(1234.5), "1 234,5");
});

/**
 * Le seul point qui compte vraiment : le résultat ne doit dépendre d'aucune
 * donnée ICU, sinon l'hydratation casse à nouveau (React #418 sur /admin).
 */
test("le rendu ne dépend pas de l'ICU du moteur", () => {
  assert.equal(nombre(94416).includes(" "), false);
  assert.equal(nombre(94416).includes(","), false);
  assert.equal(nombre(1e21), "1e+21");
  assert.equal(nombre(Number.NaN), "0");
  assert.equal(nombre(Number.POSITIVE_INFINITY), "0");
});

test("un montant rond ne traîne pas de décimales", () => {
  assert.equal(formatPrice(1200, "EUR"), "12 €");
  assert.equal(formatPrice(0, "EUR"), "0 €");
});

test("les centimes s'écrivent avec une virgule", () => {
  assert.equal(formatPrice(960, "EUR"), "9,60 €");
  assert.equal(formatPrice(1999, "CHF"), "19,99 CHF");
});

test("une devise inconnue s'écrit telle quelle", () => {
  assert.equal(formatPrice(2500, "USD"), "25 USD");
});

test("les prix s'écrivent à l'anglaise en anglais", () => {
  assert.equal(formatPrice(1200, "EUR", "en"), "€12");
  assert.equal(formatPrice(960, "EUR", "en"), "€9.60");
  assert.equal(formatPrice(960, "EUR"), "9,60 €");
  assert.equal(formatPrice(500, "CHF", "en"), "CHF 5");
});
