import assert from "node:assert/strict";
import test from "node:test";
import { jsonLd } from "./json-ld";

test("le JSON reste relisable à l'identique", () => {
  const donnees = { "@type": "FAQPage", nom: "Tarifs", n: 12 };
  assert.deepEqual(JSON.parse(jsonLd(donnees)), donnees);
});

test("une balise fermante venue du contenu ne peut pas sortir du bloc", () => {
  // Le cas réel : quelqu'un colle ceci dans une réponse de la FAQ depuis la
  // console. Sans échappement, le navigateur fermerait le script ici.
  const piege = { a: "Voir </script><img src=x onerror=alert(1)> plus bas." };
  const rendu = jsonLd(piege);

  assert.ok(!rendu.includes("</script>"), "la balise fermante subsiste");
  assert.ok(!rendu.includes("<img"), "du HTML subsiste");
  // Échappé, mais pas altéré : l'analyseur retrouve le texte exact.
  assert.equal(JSON.parse(rendu).a, piege.a);
});

test("les accents et apostrophes traversent sans dommage", () => {
  const donnees = { q: "Que retient-il exactement de moi ?", a: "Ouvrez « Mémoire »." };
  assert.deepEqual(JSON.parse(jsonLd(donnees)), donnees);
});
