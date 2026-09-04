import assert from "node:assert/strict";
import { test } from "node:test";
import { decouper } from "./tranches";

test("un texte plus court que la limite ressort en une tranche", () => {
  assert.deepEqual(decouper("trois mots ici", 100), ["trois mots ici"]);
});

test("la coupe tombe sur une fin de ligne", () => {
  // Une note coupee en deux donnerait deux demi-faits, et le tri en tirerait
  // deux notes fausses plutot qu'une vraie.
  const texte = "- il vit en Valais\n- il developpe PinAI\n- il ecrit en francais";
  const tranches = decouper(texte, 40);
  assert.equal(tranches.length, 2);
  assert.ok(tranches.every((t) => !t.startsWith("-il") && t.startsWith("-")));
  assert.equal(tranches.join("\n"), texte);
});

test("aucune tranche ne depasse la limite", () => {
  const texte = Array.from({ length: 200 }, (_, i) => `ligne numero ${i}`).join("\n");
  for (const t of decouper(texte, 120)) {
    assert.ok(t.length <= 120, `tranche de ${t.length} caracteres`);
  }
});

test("rien ne se perd en chemin", () => {
  const texte = Array.from({ length: 50 }, (_, i) => `fait ${i} sur la personne`).join("\n");
  const recolle = decouper(texte, 90).join("\n");
  assert.equal(recolle, texte);
});

test("un pave sans retour a la ligne se coupe sur une espace", () => {
  const texte = Array.from({ length: 80 }, () => "mot").join(" ");
  const tranches = decouper(texte, 100);
  assert.ok(tranches.length > 1);
  assert.ok(tranches.every((t) => t.length <= 100));
  assert.equal(tranches.join(" "), texte);
});

test("un seul mot plus long que la limite est coupe au caractere", () => {
  // Sans ce dernier recours, la boucle ne consommerait rien et tournerait
  // indefiniment.
  const texte = "a".repeat(250);
  const tranches = decouper(texte, 100);
  assert.equal(tranches.length, 3);
  assert.equal(tranches.join(""), texte);
});

test("un texte vide rend tout de meme une tranche", () => {
  assert.deepEqual(decouper("   ", 100), ["   "]);
});
