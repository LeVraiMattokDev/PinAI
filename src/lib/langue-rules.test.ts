import { test } from "node:test";
import assert from "node:assert/strict";
import { langueDemandee, langueDuNavigateur } from "./langue-rules";

test("le choix explicite l'emporte sur le navigateur", () => {
  assert.equal(langueDemandee("en", "fr-CH,fr;q=0.9"), "en");
  assert.equal(langueDemandee("fr", "en-US,en"), "fr");
  assert.equal(langueDemandee("de", "en-US"), "en");
});

test("seul un anglais préféré au français fait basculer", () => {
  assert.equal(langueDuNavigateur("en-US,en;q=0.9"), "en");
  assert.equal(langueDuNavigateur("de-CH,en;q=0.8"), "en");
  assert.equal(langueDuNavigateur("de-CH,fr;q=0.9,en;q=0.8"), "fr");
  assert.equal(langueDuNavigateur("en;q=0.5,fr;q=0.9"), "fr");
});

test("sans indication utile, le français", () => {
  assert.equal(langueDuNavigateur(null), "fr");
  assert.equal(langueDuNavigateur(""), "fr");
  assert.equal(langueDuNavigateur("de-CH,it"), "fr");
  assert.equal(langueDuNavigateur("en;q=0"), "fr");
});
