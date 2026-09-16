import assert from "node:assert/strict";
import test from "node:test";
import {
  abonnementDuCheckout,
  CLE_CHECKOUT_EN_COURS,
  CLE_EQUIPE,
  CLE_CREDIT_CENTIMES,
  CLE_CREDIT_COMPTE,
  metadonneesDeFinalisation,
  rechargeDuCheckout,
  suiteAbonnement,
} from "./stripe-webhook-rules";

test("un abonnement sans métadonnée PinAI est cherché puis traité comme personnel", () => {
  assert.equal(suiteAbonnement({ metadata: {} }), "equipe-puis-personnel");
});

test("un abonnement qui nomme son équipe va directement à l'équipe", () => {
  assert.equal(
    suiteAbonnement({ metadata: { [CLE_EQUIPE]: "org_1" } }),
    "equipe"
  );
});

test("un Checkout d'équipe encore ouvert n'applique rien", () => {
  assert.equal(
    suiteAbonnement({ metadata: { [CLE_CHECKOUT_EN_COURS]: "pending_1" } }),
    "attendre"
  );
});

test("l'attente l'emporte sur l'équipe tant que la finalisation n'a pas eu lieu", () => {
  // Entre le paiement et l'écriture de l'équipe, l'abonnement porte les deux
  // clés. Traiter ce cas comme « équipe » appliquerait des sièges à une
  // équipe qui n'existe pas encore en base.
  assert.equal(
    suiteAbonnement({
      metadata: { [CLE_EQUIPE]: "org_1", [CLE_CHECKOUT_EN_COURS]: "pending_1" },
    }),
    "attendre"
  );
});

test("une métadonnée vidée par Stripe ne retient plus l'abonnement", () => {
  // C'est l'état exact laissé par `metadonneesDeFinalisation` avant que Stripe
  // ne retire la clé : la chaîne vide doit se lire comme une absence.
  assert.equal(
    suiteAbonnement({
      metadata: { [CLE_EQUIPE]: "org_1", [CLE_CHECKOUT_EN_COURS]: "" },
    }),
    "equipe"
  );
});

test("un checkout d'abonnement rend l'identifiant, développé ou non", () => {
  assert.equal(
    abonnementDuCheckout({ mode: "subscription", subscription: "sub_1" }),
    "sub_1"
  );
  assert.equal(
    abonnementDuCheckout({ mode: "subscription", subscription: { id: "sub_1" } }),
    "sub_1"
  );
});

test("un paiement ponctuel n'ouvre aucun abonnement", () => {
  assert.equal(
    abonnementDuCheckout({ mode: "payment", subscription: null }),
    null
  );
  // Un mode « payment » qui porterait malgré tout un abonnement ne doit pas
  // davantage ouvrir de forfait : c'est le mode qui décide.
  assert.equal(
    abonnementDuCheckout({ mode: "payment", subscription: "sub_1" }),
    null
  );
});

test("une session sans abonnement ni mode connu ne déclenche rien", () => {
  assert.equal(abonnementDuCheckout({}), null);
  assert.equal(
    abonnementDuCheckout({ mode: "subscription", subscription: null }),
    null
  );
});

test("la finalisation nomme l'équipe et efface la clé d'attente", () => {
  const metadonnees = metadonneesDeFinalisation("org_7");
  assert.equal(metadonnees[CLE_EQUIPE], "org_7");
  // La chaîne vide est la façon dont Stripe supprime une clé. Omettre
  // l'entrée laisserait l'abonnement en « attendre » pour toujours.
  assert.ok(CLE_CHECKOUT_EN_COURS in metadonnees);
  assert.equal(metadonnees[CLE_CHECKOUT_EN_COURS], "");
});

test("un abonnement finalisé est aussitôt traité comme une équipe", () => {
  // Le tour complet : ce que la finalisation écrit doit sortir de l'attente.
  assert.equal(
    suiteAbonnement({ metadata: metadonneesDeFinalisation("org_7") }),
    "equipe"
  );
});

test("une recharge de crédits se reconnaît à ses métadonnées", () => {
  assert.deepEqual(
    rechargeDuCheckout({
      metadata: { [CLE_CREDIT_COMPTE]: "user_1", [CLE_CREDIT_CENTIMES]: "1000" },
    }),
    // 1 000 centimes = 10 €, soit dix millions de micro-euros.
    { userId: "user_1", micros: 10_000_000 },
  );
});

test("un checkout ordinaire n'est jamais pris pour une recharge", () => {
  assert.equal(rechargeDuCheckout({ metadata: {} }), null);
  assert.equal(rechargeDuCheckout({}), null);
  assert.equal(rechargeDuCheckout({ metadata: null }), null);
});

test("une recharge sans compte ou sans montant ne crédite personne", () => {
  // Mieux vaut ne rien créditer que de créditer au hasard : le paiement est
  // retrouvable chez Stripe, un crédit fantôme ne l'est pas.
  assert.equal(rechargeDuCheckout({ metadata: { [CLE_CREDIT_CENTIMES]: "1000" } }), null);
  assert.equal(rechargeDuCheckout({ metadata: { [CLE_CREDIT_COMPTE]: "user_1" } }), null);
});

test("un montant négatif, nul ou illisible est refusé", () => {
  for (const centimes of ["-500", "0", "abc", "12.5"]) {
    assert.equal(
      rechargeDuCheckout({
        metadata: { [CLE_CREDIT_COMPTE]: "user_1", [CLE_CREDIT_CENTIMES]: centimes },
      }),
      null,
      centimes,
    );
  }
});
