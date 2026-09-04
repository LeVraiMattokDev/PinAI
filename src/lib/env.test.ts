import assert from "node:assert/strict";
import { test } from "node:test";
import { nombreEnv, texteEnv } from "./env";

/** Pose une variable le temps d'un test, et la remet comme elle était. */
function avec(nom: string, valeur: string | undefined, faire: () => void) {
  const avant = process.env[nom];
  if (valeur === undefined) delete process.env[nom];
  else process.env[nom] = valeur;
  try {
    faire();
  } finally {
    if (avant === undefined) delete process.env[nom];
    else process.env[nom] = avant;
  }
}

test("une variable vide vaut une variable absente", () => {
  // C'est tout le sujet : l'installation ecrit OPENROUTER_UTILITY_MODEL=""
  // quand la question reste sans reponse, et le modele partait vide chez le
  // fournisseur — « No models provided », 400.
  avec("PINAI_TEST", "", () => assert.equal(texteEnv("PINAI_TEST"), undefined));
  avec("PINAI_TEST", "   ", () =>
    assert.equal(texteEnv("PINAI_TEST"), undefined),
  );
  avec("PINAI_TEST", undefined, () =>
    assert.equal(texteEnv("PINAI_TEST"), undefined),
  );
});

test("une variable renseignee est rendue sans ses espaces", () => {
  avec("PINAI_TEST", "  z-ai/glm-5.3-flash  ", () =>
    assert.equal(texteEnv("PINAI_TEST"), "z-ai/glm-5.3-flash"),
  );
});

test("un nombre vide retombe sur le repli, et non sur zero", () => {
  // Number("") vaut 0 : un pool de zero connexion, ou un quota de zero jeton
  // qui se lit « illimite ». Le repli est la seule valeur defendable.
  avec("PINAI_TEST", "", () => assert.equal(nombreEnv("PINAI_TEST", 10), 10));
  avec("PINAI_TEST", undefined, () =>
    assert.equal(nombreEnv("PINAI_TEST", 10), 10),
  );
});

test("un nombre illisible retombe aussi sur le repli", () => {
  avec("PINAI_TEST", "beaucoup", () =>
    assert.equal(nombreEnv("PINAI_TEST", 10), 10),
  );
});

test("un zero explicitement ecrit est respecte", () => {
  // Zero veut dire quelque chose dans cette application — un quota illimite —
  // et l'ecrire est un choix, pas un oubli.
  avec("PINAI_TEST", "0", () => assert.equal(nombreEnv("PINAI_TEST", 10), 0));
});
