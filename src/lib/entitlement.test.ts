import assert from "node:assert/strict";
import { test } from "node:test";
import { betterPlan, echeancePassee } from "./entitlement-rules";

test("un siège peut améliorer le forfait effectif sans muter le forfait personnel", () => {
  const personal = { budgetMensuelCents: 20_000, priceMonthlyCents: 1200 };
  const seat = { budgetMensuelCents: 80_000, priceMonthlyCents: 3000 };
  assert.equal(betterPlan(personal, seat), seat);
});

test("un quota illimité est traité comme le droit le plus généreux", () => {
  const unlimited = { budgetMensuelCents: 0, priceMonthlyCents: 5000 };
  const limited = { budgetMensuelCents: 1_000_000, priceMonthlyCents: 9000 };
  assert.equal(betterPlan(limited, unlimited), unlimited);
});

test("un forfait attribué jusqu'à une date s'arrête à cette date même", () => {
  const fin = new Date("2026-11-01T00:00:00Z");
  assert.equal(echeancePassee(fin, new Date("2026-10-31T23:59:59Z")), false);
  assert.equal(echeancePassee(fin, fin), true);
  assert.equal(echeancePassee(null, new Date()), false);
});
