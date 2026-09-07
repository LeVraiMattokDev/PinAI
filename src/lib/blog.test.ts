import assert from "node:assert/strict";
import { test } from "node:test";
import { toDate } from "./serialized-date";

test("les dates d'articles sérialisées par le cache redeviennent des dates", () => {
  assert.equal(
    toDate("2026-09-07T19:15:13.000Z")?.toISOString(),
    "2026-09-07T19:15:13.000Z"
  );
});
