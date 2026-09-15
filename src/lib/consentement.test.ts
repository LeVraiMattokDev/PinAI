import assert from "node:assert/strict";
import test from "node:test";
import {
  CLE_CONSENTEMENT,
  consentementDuDocument,
  cookieConsentement,
  cookieEfface,
  lireConsentement,
} from "./consentement";

test("seules les deux valeurs attendues sont un choix", () => {
  assert.equal(lireConsentement("accepte"), "accepte");
  assert.equal(lireConsentement("refuse"), "refuse");
});

test("tout le reste vaut absence de choix, donc pas de mesure", () => {
  // Le point qui compte : une valeur inconnue, vide ou bricolée à la main ne
  // doit jamais ouvrir la mesure. En cas de doute, on ne charge rien.
  for (const brut of ["oui", "true", "1", "", "   ", undefined, null]) {
    assert.equal(lireConsentement(brut), null, JSON.stringify(brut));
  }
});

test("le cookie porte le choix, son chemin et sa durée", () => {
  const pose = cookieConsentement("accepte", true);
  assert.match(pose, new RegExp(`^${CLE_CONSENTEMENT}=accepte`));
  assert.match(pose, /Path=\//);
  assert.match(pose, /SameSite=Lax/);
  // Treize mois, exprimés en secondes.
  assert.match(pose, /Max-Age=33696000/);
});

test("Secure seulement en HTTPS", () => {
  // En développement on sert en clair : un cookie `Secure` serait ignoré et le
  // bandeau reviendrait à chaque chargement.
  assert.match(cookieConsentement("refuse", true), /Secure/);
  assert.doesNotMatch(cookieConsentement("refuse", false), /Secure/);
});

test("le choix se relit parmi d'autres cookies", () => {
  const cookies = `autre=1; ${CLE_CONSENTEMENT}=refuse; session=abc`;
  assert.equal(consentementDuDocument(cookies), "refuse");
});

test("un cookie voisin au nom proche ne se fait pas passer pour le nôtre", () => {
  assert.equal(consentementDuDocument("pinai-mesure-test=accepte"), null);
  assert.equal(consentementDuDocument(""), null);
});

test("effacer le choix repart de zéro, donc sans mesure", () => {
  // Fermer la question sans y répondre ne peut jamais valoir acceptation :
  // le cookie est retiré, et l'absence de cookie vaut absence de consentement.
  const efface = cookieEfface(true);
  assert.match(efface, new RegExp(`^${CLE_CONSENTEMENT}=;`));
  assert.match(efface, /Max-Age=0/);
  assert.equal(consentementDuDocument(`${CLE_CONSENTEMENT}=`), null);
});
