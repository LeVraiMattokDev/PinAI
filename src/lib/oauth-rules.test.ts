import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendOAuthResult,
  redirectUriAllowed,
  scopesAllowed,
  sha256Base64Url,
  validPkceVerifier,
} from "./oauth-rules";

test("PKCE S256 produit le challenge OAuth attendu", () => {
  assert.equal(
    sha256Base64Url("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});

test("un verifier PKCE trop court ou mal formé est refusé", () => {
  assert.equal(validPkceVerifier("court"), false);
  assert.equal(validPkceVerifier("a".repeat(43)), true);
  assert.equal(validPkceVerifier("a".repeat(42) + "!"), false);
});

test("PinCode accepte uniquement une redirection loopback locale", () => {
  assert.equal(redirectUriAllowed("http://127.0.0.1:43129/callback", [], true), true);
  assert.equal(redirectUriAllowed("http://localhost:43129/callback", [], true), false);
  assert.equal(redirectUriAllowed("https://evil.example/callback", [], true), false);
  assert.equal(redirectUriAllowed("http://127.0.0.1:43129/other", [], true), false);
});

test("les scopes doivent tous appartenir à l'application", () => {
  assert.equal(scopesAllowed(["ai.generate"], ["ai.generate"]), true);
  assert.equal(scopesAllowed(["ai.generate", "team.read"], ["ai.generate"]), false);
  assert.equal(scopesAllowed([], ["ai.generate"]), false);
});

test("le state est conservé dans le retour OAuth", () => {
  const url = new URL(appendOAuthResult("http://127.0.0.1:3000/callback", { code: "abc", state: "xyz" }));
  assert.equal(url.searchParams.get("code"), "abc");
  assert.equal(url.searchParams.get("state"), "xyz");
});
