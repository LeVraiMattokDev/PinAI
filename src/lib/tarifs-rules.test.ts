import assert from "node:assert/strict";
import { test } from "node:test";
import { remiseAnnuelle, volumesRelatifs } from "./tarifs-rules";

test("le volume se lit par rapport au plus petit forfait borné", () => {
  assert.deepEqual(volumesRelatifs([58, 195, 978, 2347, 6600]), ["×1", "×3,4", "×17", "×40", "×114"]);
});

test("un budget nul est illimité, pas la référence", () => {
  assert.deepEqual(volumesRelatifs([0, 100, 250]), ["Illimité", "×1", "×2,5"]);
  assert.deepEqual(volumesRelatifs([0, 0]), [null, null]);
});

test("la remise annuelle ne s'invente pas", () => {
  assert.equal(remiseAnnuelle(2000, 1600), 20);
  assert.equal(remiseAnnuelle(0, 0), null);
  assert.equal(remiseAnnuelle(500, null), null);
  assert.equal(remiseAnnuelle(500, 500), null);
});
