import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { creerDefi, lireSolution, verifierSolution, DUREE_DEFI_MS } from "./captcha-rules";

const SECRET = "secret-de-test";
const T0 = 1_800_000_000_000;

/** Ce que fait le navigateur : essayer chaque nombre jusqu'à l'empreinte. */
function resoudre(d: ReturnType<typeof creerDefi>) {
  for (let n = 0; n <= d.max; n++) {
    if (createHash("sha256").update(d.sel + n).digest("hex") === d.defi) {
      return { sel: d.sel, nombre: n, signature: d.signature };
    }
  }
  throw new Error("sans solution");
}

test("un défi résolu passe, et seulement avec le bon nombre", () => {
  const d = creerDefi(SECRET, T0, 1234);
  const s = resoudre(d);
  assert.equal(s.nombre, 1234);
  assert.deepEqual(verifierSolution(SECRET, s, T0 + 1000), { ok: true });
  assert.deepEqual(verifierSolution(SECRET, { ...s, nombre: 1235 }, T0), { ok: false, raison: "faux" });
});

test("un défi ne se forge pas sans le secret", () => {
  const d = creerDefi("autre-secret", T0, 42);
  assert.deepEqual(verifierSolution(SECRET, resoudre(d), T0), { ok: false, raison: "faux" });
});

test("l'échéance est signée avec le sel : la repousser invalide la solution", () => {
  const s = resoudre(creerDefi(SECRET, T0, 7));
  assert.deepEqual(verifierSolution(SECRET, s, T0 + DUREE_DEFI_MS + 1), { ok: false, raison: "expire" });
  const repousse = { ...s, sel: s.sel.replace(/\.\d+$/, `.${T0 + 10 * DUREE_DEFI_MS}`) };
  assert.deepEqual(verifierSolution(SECRET, repousse, T0 + DUREE_DEFI_MS + 1), { ok: false, raison: "faux" });
});

test("ce que le formulaire envoie se relit, le reste est refusé", () => {
  const s = { sel: "a.1", nombre: 3, signature: "ab" };
  assert.deepEqual(lireSolution(Buffer.from(JSON.stringify(s)).toString("base64")), s);
  assert.equal(lireSolution("pas du base64 json"), null);
  assert.equal(lireSolution(undefined), null);
  assert.deepEqual(verifierSolution(SECRET, null, T0), { ok: false, raison: "illisible" });
});
