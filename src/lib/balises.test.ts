import assert from "node:assert/strict";
import { test } from "node:test";
import { lireBalises, longueurSure, sansBalises } from "./balises";

test("une note de mémoire est lue puis retirée du texte", () => {
  const brut =
    "Bonne idée.\n\n<memoire>Il tient une boutique à Sion.</memoire>\n\nVoici la suite.";
  const b = lireBalises(brut);
  assert.deepEqual(b.memoires, ["Il tient une boutique à Sion."]);
  assert.equal(b.visible, "Bonne idée.\n\nVoici la suite.");
  assert.ok(!b.visible.includes("memoire"));
});

test("les noms que le modèle emploie spontanément sont acceptés", () => {
  for (const nom of ["memory", "info", "note", "retenir"]) {
    const b = lireBalises(`Salut <${nom}>Il est graphiste.</${nom}>`);
    assert.deepEqual(b.memoires, ["Il est graphiste."], `balise <${nom}>`);
  }
});

test("le titre et l'oubli voyagent dans la même réponse", () => {
  const b = lireBalises(
    "<titre>Palette de la boutique</titre>D'accord.<oublie>Il habite à Genève.</oublie><memoire>Il habite à Sion.</memoire>"
  );
  assert.equal(b.titre, "Palette de la boutique");
  assert.deepEqual(b.oublis, ["Il habite à Genève."]);
  assert.deepEqual(b.memoires, ["Il habite à Sion."]);
  assert.equal(b.visible, "D'accord.");
});

test("une balise restée ouverte ne fuit pas jusqu'à l'écran", () => {
  assert.equal(sansBalises("Voilà.\n\n<memoire>Il aime le vé"), "Voilà.");
});

test("le raisonnement Qwen ne rejoint ni l'écran ni l'historique", () => {
  const brut = "<think>Raisonnement interne.</think>Voici la réponse.";
  assert.equal(sansBalises(brut), "Voici la réponse.");
  assert.equal(sansBalises("<think>Raisonnement interrompu"), "");
});

test("la casse de la balise n'a pas d'importance", () => {
  assert.deepEqual(lireBalises("<MEMOIRE>Il a 34 ans.</MEMOIRE>").memoires, [
    "Il a 34 ans.",
  ]);
});

test("une balise vide n'écrit rien en mémoire", () => {
  assert.deepEqual(lireBalises("Bien sûr. <memoire>  </memoire>").memoires, []);
});

test("on ne retient pas plus de trois notes par réponse", () => {
  const brut = Array.from(
    { length: 5 },
    (_, i) => `<memoire>Note numero ${i}</memoire>`
  ).join(" ");
  assert.equal(lireBalises(brut).memoires.length, 3);
});

test("le flux s'arrête avant ce qui pourrait amorcer une balise", () => {
  // Rien à cacher : tout peut partir.
  assert.equal(longueurSure("Bonjour."), 8);
  // Une balise ouverte : on s'arrête à son chevron.
  assert.equal(longueurSure("Bonjour.<memoire>Il"), 8);
  // Un chevron isolé en fin de flux peut être le début d'une balise.
  assert.equal(longueurSure("Bonjour.<me"), 8);
  // Loin derrière, le même chevron ne menace plus rien.
  const texte = "a<b" + "x".repeat(40);
  assert.equal(longueurSure(texte), texte.length);
});

test("le texte diffusé grandit sans jamais reculer", () => {
  // Ce que la route /api/chat fait à chaque morceau reçu : elle rejoue le
  // découpage sur le cumul. Si la longueur sûre reculait, le navigateur
  // recevrait un texte plus court que celui déjà affiché.
  const complet =
    "Voici la réponse.<memoire>Il aime le vélo.</memoire> Et la fin.";
  let vu = 0;
  for (let i = 1; i <= complet.length; i += 1) {
    const brut = complet.slice(0, i);
    const visible = sansBalises(brut.slice(0, longueurSure(brut)));
    assert.ok(
      visible.length >= vu,
      `le texte visible a reculé à l'indice ${i}`
    );
    vu = visible.length;
  }
  assert.equal(sansBalises(complet), "Voici la réponse. Et la fin.");
});
