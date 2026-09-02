import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice } from "./format";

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
