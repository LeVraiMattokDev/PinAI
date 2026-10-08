import { test } from "node:test";
import assert from "node:assert/strict";
import { forfaitEnLangue, periodeEnLangue, texteEnLangue } from "./textes-base-rules";

const pro = {
  tagline: "Assez pour cesser de surveiller le compteur.",
  taglineEn: "Enough to stop watching the meter.",
  features: ["Support prioritaire"],
  featuresEn: [] as string[],
  badge: "Populaire",
  badgeEn: "Popular",
  perLabel: "/ mois",
  perLabelYearly: null,
};

test("l'anglais remplace le français quand il est saisi", () => {
  const en = forfaitEnLangue(pro, "en");
  assert.equal(en.tagline, "Enough to stop watching the meter.");
  assert.equal(en.badge, "Popular");
  assert.equal(en.perLabel, "/ month");
});

test("une colonne anglaise vide retombe sur le français", () => {
  assert.deepEqual(forfaitEnLangue(pro, "en").features, ["Support prioritaire"]);
  assert.equal(texteEnLangue("Bonjour", "  ", "en"), "Bonjour");
});

test("le français ne bouge pas", () => {
  assert.deepEqual(forfaitEnLangue(pro, "fr"), pro);
  assert.equal(periodeEnLangue("/ quinzaine", "en"), "/ quinzaine");
});
