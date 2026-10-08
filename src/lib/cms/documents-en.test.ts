import { test } from "node:test";
import assert from "node:assert/strict";
import { docSpec } from "./documents";
import { DEFAULTS_EN } from "./documents-en";
import { champEditable } from "./edition-rules";

// Un champ oublié retomberait en français au milieu d'une page anglaise.
function manques(fr: unknown, en: unknown, chemin: string): string[] {
  if (Array.isArray(fr)) {
    if (!Array.isArray(en)) return [chemin];
    // Chaque document légal traduit s'ouvre sur « la version française fait foi ».
    if (/^legal\.docs\[\d+\]\.sections\[0\]\.paras$/.test(chemin) && en.length === fr.length + 1) en = en.slice(1);
    if (fr.length !== (en as unknown[]).length) return [`${chemin} (${fr.length} en français, ${(en as unknown[]).length} en anglais)`];
    return fr.flatMap((x, i) => manques(x, (en as unknown[])[i], `${chemin}[${i}]`));
  }
  if (fr && typeof fr === "object") {
    if (!en || typeof en !== "object") return [chemin];
    return Object.keys(fr).flatMap((k) => manques((fr as Record<string, unknown>)[k], (en as Record<string, unknown>)[k], `${chemin}.${k}`));
  }
  if (typeof fr === "string") return typeof en === "string" && en.trim() ? [] : [chemin];
  return [];
}

test("chaque document traduit l'est en entier", () => {
  for (const [cle, en] of Object.entries(DEFAULTS_EN)) {
    const fr = docSpec(cle)?.defaults as Record<string, unknown> | undefined;
    assert.ok(fr, `document inconnu : ${cle}`);
    // Les réglages encore éditables (remise étudiante…) ne sont pas des textes.
    const textes = Object.fromEntries(Object.entries(fr).filter(([champ]) => !champEditable(cle, champ)));
    assert.deepEqual(manques(textes, en, cle), []);
  }
});
