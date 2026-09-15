import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIp, rateLimit, tooManyRequests } from "./ratelimit";

// Les compteurs vivent dans le module : chaque test prend sa propre clé.
let n = 0;
const cle = () => `test-${(n += 1)}`;

test("les premiers appels passent, celui de trop est refusé", () => {
  const k = cle();
  for (let i = 0; i < 3; i += 1) {
    assert.equal(rateLimit(k, 3, 60_000).ok, true, `appel ${i + 1}`);
  }
  const refus = rateLimit(k, 3, 60_000);
  assert.equal(refus.ok, false);
  assert.ok(refus.retryAfterSeconds > 0 && refus.retryAfterSeconds <= 60);
});

test("deux clés ne partagent pas leur compteur", () => {
  const a = cle();
  const b = cle();
  assert.equal(rateLimit(a, 1, 60_000).ok, true);
  assert.equal(rateLimit(a, 1, 60_000).ok, false);
  assert.equal(rateLimit(b, 1, 60_000).ok, true);
});

test("la fenêtre glisse : le droit revient sans redémarrer le serveur", async () => {
  const k = cle();
  assert.equal(rateLimit(k, 1, 30).ok, true);
  assert.equal(rateLimit(k, 1, 30).ok, false);
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(rateLimit(k, 1, 30).ok, true);
});

test("un refus ne consomme pas de crédit supplémentaire", () => {
  // Sinon un client qui insiste repousserait indéfiniment sa propre
  // réouverture, et la limite deviendrait un bannissement.
  const k = cle();
  assert.equal(rateLimit(k, 1, 10_000).ok, true);
  const premier = rateLimit(k, 1, 10_000);
  const dixieme = (() => {
    let v = premier;
    for (let i = 0; i < 9; i += 1) v = rateLimit(k, 1, 10_000);
    return v;
  })();
  assert.ok(dixieme.retryAfterSeconds <= premier.retryAfterSeconds);
});

test("l'adresse du client est celle que notre propre proxy a ajoutée", () => {
  // Notre nginx ajoute son observation à droite. Tout ce qui précède a été
  // écrit par l'appelant : le retenir lui laisserait choisir sa clé de
  // limitation, et donc contourner la borne sur les tentatives de connexion.
  const avec = new Request("http://x/", {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });
  assert.equal(clientIp(avec), "10.0.0.1");

  const forge = new Request("http://x/", {
    headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2, 10.0.0.1" },
  });
  assert.equal(clientIp(forge), "10.0.0.1");

  const reel = new Request("http://x/", {
    headers: { "x-real-ip": "203.0.113.9" },
  });
  assert.equal(clientIp(reel), "203.0.113.9");

  // Sans en-tête, tout le trafic se retrouverait sur une seule clé : mieux
  // vaut le savoir que de croire à une adresse.
  assert.equal(clientIp(new Request("http://x/")), "inconnu");
});

test("le refus porte l'en-tête que les clients savent lire", async () => {
  const reponse = tooManyRequests(
    { ok: false, retryAfterSeconds: 12 },
    "Trop vite."
  );
  assert.equal(reponse.status, 429);
  assert.equal(reponse.headers.get("Retry-After"), "12");
  assert.deepEqual(await reponse.json(), {
    error: "Trop vite.",
    retryAfter: 12,
  });
});
