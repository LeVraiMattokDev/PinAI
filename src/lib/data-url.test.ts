import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_CARACTERES_IMAGE,
  imageAcceptable,
  lireImage,
} from "./data-url";

/** Un GIF d'un pixel, le plus court des exemples valides. */
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("une image bien formee passe", () => {
  assert.equal(imageAcceptable(PIXEL), null);
  const lue = lireImage(PIXEL);
  assert.equal(lue.ok, true);
  if (lue.ok) {
    assert.equal(lue.type, "image/png");
    assert.ok(lue.octets.length > 0);
    // Les huit premiers octets d'un PNG ne trompent pas.
    assert.equal(lue.octets.subarray(1, 4).toString("ascii"), "PNG");
  }
});

test("ce qui n'est pas une data URL est refuse", () => {
  for (const mauvais of [
    "",
    "bonjour",
    "https://exemple.ch/carte.jpg",
    "data:image/png,pasdebase64",
    "javascript:alert(1)",
  ]) {
    assert.ok(imageAcceptable(mauvais), `accepte a tort : ${mauvais}`);
  }
});

test("un type qui n'est pas une image est refuse", () => {
  // Le piege : la forme est bonne, le contenu ne l'est pas.
  assert.ok(imageAcceptable("data:text/html;base64,PGgxPnNhbHV0PC9oMT4="));
  assert.ok(imageAcceptable("data:application/pdf;base64,JVBERi0xLjQK"));
  assert.ok(imageAcceptable("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="));
});

test("le SVG est ecarte, et ce n'est pas un oubli", () => {
  // Un SVG est un document : il peut porter du script, et serait servi depuis
  // notre domaine. Une carte d'etudiant n'a aucune raison d'en etre un.
  const motif = imageAcceptable("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=");
  assert.ok(motif?.includes("Format"));
});

test("une image trop lourde est refusee avant d'etre decodee", () => {
  const enorme = "data:image/jpeg;base64," + "A".repeat(MAX_CARACTERES_IMAGE);
  const motif = imageAcceptable(enorme);
  assert.ok(motif?.includes("lourde"), motif ?? "acceptee a tort");
});

test("ce qui n'est pas une chaine ne casse rien", () => {
  for (const valeur of [null, undefined, 42, {}, []]) {
    assert.ok(imageAcceptable(valeur), `accepte a tort : ${String(valeur)}`);
  }
});

test("lireImage refuse ce que imageAcceptable refuse", () => {
  const lue = lireImage("data:text/html;base64,PGgxPjwvaDE+");
  assert.equal(lue.ok, false);
});
