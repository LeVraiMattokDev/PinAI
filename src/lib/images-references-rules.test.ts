import { test } from "node:test";
import assert from "node:assert/strict";
import { adressePrivee, lireDecision, lireRecherche, MAX_REFERENCES, typeReference, urlAcceptable } from "./images-references-rules";

test("une décision sans sujet à chercher ne déclenche rien", () => {
  assert.deepEqual(lireDecision({ reference: true, recherche: "  " }), { reference: false, recherche: null });
  assert.deepEqual(lireDecision(null), { reference: false, recherche: null });
  assert.deepEqual(lireDecision({ reference: "oui", recherche: "Totoro" }), { reference: false, recherche: null });
  assert.deepEqual(lireDecision({ reference: true, recherche: " Totoro " }), { reference: true, recherche: "Totoro" });
});

test("la recherche retombe sur la demande et ne garde que des liens acceptables", () => {
  const r = lireRecherche({ images: ["http://127.0.0.1/a.png", "https://upload.wikimedia.org/a.jpg", "https://upload.wikimedia.org/a.jpg", 4] }, "un dessin");
  assert.equal(r.prompt, "un dessin");
  assert.deepEqual(r.images, ["https://upload.wikimedia.org/a.jpg"]);
  const beaucoup = lireRecherche({ prompt: "x", images: ["a", "b", "c", "d", "e"].map((n) => `https://ex.com/${n}.png`) }, "d");
  assert.equal(beaucoup.images.length, MAX_REFERENCES);
});

test("les adresses internes sont refusées", () => {
  for (const url of [
    "http://localhost/a.png",
    "http://10.0.0.5/a.png",
    "http://169.254.169.254/latest",
    "http://[::1]/a.png",
    "http://[::ffff:192.168.1.1]/a.png",
    "https://intranet/a.png",
    "https://ex.com:8080/a.png",
    "https://u:p@ex.com/a.png",
    "file:///etc/passwd",
    "pas une url",
  ]) assert.equal(urlAcceptable(url), false, url);
  assert.equal(urlAcceptable("https://upload.wikimedia.org/x.jpg"), true);
  assert.equal(urlAcceptable("https://93.184.216.34/x.jpg"), true);
});

test("plages privées", () => {
  for (const ip of ["127.0.0.1", "172.20.1.1", "100.64.0.1", "192.168.0.1", "0.0.0.0", "fd00::1", "fe80::1"]) assert.equal(adressePrivee(ip), true, ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) assert.equal(adressePrivee(ip), false, ip);
});

test("seuls les formats d'image courants passent", () => {
  assert.equal(typeReference("image/JPEG; charset=binary"), "image/jpeg");
  assert.equal(typeReference("image/svg+xml"), null);
  assert.equal(typeReference(null), null);
});
