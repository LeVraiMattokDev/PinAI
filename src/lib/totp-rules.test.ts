import assert from "node:assert/strict";
import { test } from "node:test";
import {
  base32,
  codeAuPas,
  depuisBase32,
  empreinteCodeSecours,
  nouveauSecret,
  nouveauxCodesSecours,
  pasA,
  uriOtpauth,
  utiliserCodeSecours,
  verifierCode,
} from "./totp-rules";

// Le secret des vecteurs de test de la RFC 6238, annexe B (SHA-1).
const RFC = Buffer.from("12345678901234567890");

test("les codes suivent les vecteurs de la RFC 6238", () => {
  assert.equal(codeAuPas(RFC, pasA(59_000), 8), "94287082");
  assert.equal(codeAuPas(RFC, pasA(1_111_111_109_000), 8), "07081804");
  assert.equal(codeAuPas(RFC, pasA(2_000_000_000_000), 8), "69279037");
  assert.equal(codeAuPas(RFC, pasA(59_000)), "287082");
});

test("le base32 fait l'aller-retour", () => {
  assert.equal(base32(RFC), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.deepEqual(depuisBase32("GEZD GNBV gy3t-QOJQ GEZDGNBVGY3TQOJQ"), RFC);
  assert.equal(depuisBase32(nouveauSecret()).length, 20);
});

test("un code est accepté une fois, avec un pas de tolérance", () => {
  const secret = base32(RFC);
  const t = 1_111_111_109_000;
  const code = codeAuPas(RFC, pasA(t));
  const premier = verifierCode(secret, code, t, null);
  assert.equal(premier.ok, true);
  // Trente secondes plus tard, le même code passe encore… sauf s'il a servi.
  assert.equal(verifierCode(secret, code, t + 30_000, null).ok, true);
  assert.equal(verifierCode(secret, code, t + 30_000, premier.ok ? premier.pas : null).ok, false);
  assert.equal(verifierCode(secret, code, t + 120_000, null).ok, false);
  assert.equal(verifierCode(secret, "12345", t, null).ok, false);
});

test("l'URI que lit l'application nomme PinAI et le compte", () => {
  const uri = uriOtpauth("ABC", "vous@exemple.ch");
  assert.match(uri, /^otpauth:\/\/totp\/PinAI%3Avous%40exemple\.ch\?secret=ABC&issuer=PinAI/);
});

test("un code de secours sert une seule fois, quelle que soit sa casse", () => {
  const codes = nouveauxCodesSecours();
  assert.equal(codes.length, 8);
  assert.match(codes[0], /^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/);
  const empreintes = codes.map(empreinteCodeSecours);
  const reste = utiliserCodeSecours(empreintes, codes[3].toLowerCase());
  assert.equal(reste?.length, 7);
  assert.equal(utiliserCodeSecours(reste ?? [], codes[3]), null);
});
