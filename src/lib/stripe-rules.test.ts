import assert from "node:assert/strict";
import { test } from "node:test";
import {
  abonnementDonneDroit,
  planIdApresAbonnement,
  quantitesDeSieges,
} from "./stripe-rules";

test("seuls les statuts payants ou en relance donnent droit au forfait", () => {
  assert.equal(abonnementDonneDroit("active"), true);
  assert.equal(abonnementDonneDroit("trialing"), true);
  assert.equal(abonnementDonneDroit("past_due"), true);
  assert.equal(abonnementDonneDroit("canceled"), false);
  assert.equal(abonnementDonneDroit("incomplete_expired"), false);
  assert.equal(abonnementDonneDroit(null), false);
  assert.equal(abonnementDonneDroit(undefined), false);
});

test("un prix archivé ne fait pas perdre son forfait à un abonné qui paie", () => {
  // Le cas du changement de tarif en console : l'ancien `price_…` ne
  // correspond plus à aucun forfait, mais l'abonnement est bien actif.
  const decision = planIdApresAbonnement({
    donneDroit: true,
    trouve: null,
    actuel: "plan_atelier",
    gratuit: "plan_gratuit",
  });
  assert.deepEqual(decision, { planId: "plan_atelier", conserve: true });
});

test("le forfait retrouvé l'emporte sur celui déjà en place", () => {
  const decision = planIdApresAbonnement({
    donneDroit: true,
    trouve: "plan_studio",
    actuel: "plan_atelier",
    gratuit: "plan_gratuit",
  });
  assert.deepEqual(decision, { planId: "plan_studio", conserve: false });
});

test("un abonnement éteint retombe sur le forfait gratuit", () => {
  const decision = planIdApresAbonnement({
    donneDroit: false,
    trouve: null,
    actuel: "plan_atelier",
    gratuit: "plan_gratuit",
  });
  assert.deepEqual(decision, { planId: "plan_gratuit", conserve: false });
});

test("sans forfait gratuit ni forfait en place, le compte n'en a aucun", () => {
  assert.deepEqual(
    planIdApresAbonnement({ donneDroit: false, trouve: null, actuel: null, gratuit: null }),
    { planId: null, conserve: false },
  );
  assert.deepEqual(
    planIdApresAbonnement({ donneDroit: true, trouve: null, actuel: null, gratuit: null }),
    { planId: null, conserve: false },
  );
});

test("les quantités envoyées à Stripe cumulent sièges existants et ajouts", () => {
  const quantites = quantitesDeSieges(
    [{ planId: "studio" }, { planId: "studio" }, { planId: "atelier" }],
    [{ planId: "studio", quantity: 50 }],
  );
  assert.equal(quantites.get("studio"), 52);
  assert.equal(quantites.get("atelier"), 1);
});

test("un ajout sur un forfait encore sans siège part de zéro", () => {
  const quantites = quantitesDeSieges([], [{ planId: "studio", quantity: 5 }]);
  assert.deepEqual([...quantites.entries()], [["studio", 5]]);
});

test("deux ajouts vus séparément ne se confondent jamais en un seul", () => {
  // Le bug de facturation : deux requêtes concurrentes qui lisent le même
  // état poussent la même quantité absolue. Le calcul doit rester monotone,
  // ce qui n'a de sens que si l'appelant sérialise les deux opérations.
  const premier = quantitesDeSieges(
    Array.from({ length: 5 }, () => ({ planId: "studio" })),
    [{ planId: "studio", quantity: 50 }],
  );
  assert.equal(premier.get("studio"), 55);

  const second = quantitesDeSieges(
    Array.from({ length: 55 }, () => ({ planId: "studio" })),
    [{ planId: "studio", quantity: 50 }],
  );
  assert.equal(second.get("studio"), 105);
});
