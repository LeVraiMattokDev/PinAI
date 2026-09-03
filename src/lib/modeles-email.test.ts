import assert from "node:assert/strict";
import { test } from "node:test";
import { EMAIL_CONNEXION, remplacer } from "./modeles-email";

test("une mention est remplacee par sa valeur", () => {
  assert.equal(
    remplacer("Ouvert depuis {appareil}.", { appareil: "Chrome sur Windows" }),
    "Ouvert depuis Chrome sur Windows.",
  );
});

test("plusieurs mentions dans la meme phrase", () => {
  assert.equal(
    remplacer("{appareil}, le {date}.", {
      appareil: "Firefox sur Linux",
      date: "3 septembre 2026",
    }),
    "Firefox sur Linux, le 3 septembre 2026.",
  );
});

test("une mention sans valeur disparait avec sa ponctuation", () => {
  // Sans cela : « le 3 septembre, depuis l'adresse . » — une virgule en
  // suspens et un point isolé dans la boite de reception de l'utilisateur.
  assert.equal(
    remplacer("Ouvert le {date}, depuis l'adresse {adresse}.", {
      date: "3 septembre",
      adresse: null,
    }),
    "Ouvert le 3 septembre, depuis l'adresse.",
  );
});

test("une mention inconnue ne laisse pas d'accolades", () => {
  assert.equal(remplacer("Bonjour {inconnue} !", {}), "Bonjour !");
});

test("un texte sans mention traverse intact", () => {
  const texte = "Si c'était vous, il n'y a rien à faire.";
  assert.equal(remplacer(texte, { appareil: "x" }), texte);
});

test("le modele livre de la connexion se remplit entierement", () => {
  const rendu = EMAIL_CONNEXION.corps.map((p) =>
    remplacer(p, {
      appareil: "Safari sur iPhone",
      date: "3 septembre 2026 à 07:42",
      adresse: "83.76.1.2",
    }),
  );
  assert.ok(rendu[0].includes("Safari sur iPhone"));
  assert.ok(rendu[0].includes("83.76.1.2"));
  assert.ok(!rendu.join(" ").includes("{"), "il reste une mention non remplie");
});

test("le meme modele tient sans adresse connue", () => {
  const ligne = remplacer(EMAIL_CONNEXION.corps[0], {
    appareil: "Safari sur iPhone",
    date: "3 septembre 2026 à 07:42",
    adresse: null,
  });
  assert.ok(!ligne.includes("{"));
  assert.ok(!ligne.includes(" ,"), `ponctuation en suspens : ${ligne}`);
  assert.ok(ligne.endsWith("."));
});
