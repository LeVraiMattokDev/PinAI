import assert from "node:assert/strict";
import { test } from "node:test";
import { imageQuotaState } from "./image-quota";

test("un forfait sans image bloque la génération", () => {
  assert.deepEqual(imageQuotaState(0, 0), {
    limit: 0,
    used: 0,
    remaining: 0,
    exceeded: true,
  });
});

test("le quota d'images reste disponible jusqu'à sa dernière génération", () => {
  assert.deepEqual(imageQuotaState(3, 2), {
    limit: 3,
    used: 2,
    remaining: 1,
    exceeded: false,
  });
  assert.deepEqual(imageQuotaState(3, 3), {
    limit: 3,
    used: 3,
    remaining: 0,
    exceeded: true,
  });
});
