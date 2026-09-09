import assert from "node:assert/strict";
import { test } from "node:test";
import { selectedSeatBundle } from "./SeatBundlePicker";

test("un achat groupé conserve plusieurs types de sièges", () => {
  assert.deepEqual(selectedSeatBundle({ plus: 3, pro: 2, lite: 0 }), [
    { planId: "plus", quantity: 3 },
    { planId: "pro", quantity: 2 },
  ]);
});

test("les quantités invalides ne partent jamais vers l'API", () => {
  assert.deepEqual(selectedSeatBundle({ plus: -1, pro: 1.5, lite: 0 }), []);
});
