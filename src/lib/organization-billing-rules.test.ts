import assert from "node:assert/strict";
import { test } from "node:test";
import {
  organizationSeatGrantsAccess,
  teamBillingGrantsAccess,
  teamCheckoutItems,
  forfaitPourSieges,
} from "./organization-billing-rules";

test("un siège validé manuellement reste actif sans Stripe", () => {
  assert.equal(organizationSeatGrantsAccess("MANUAL", "canceled"), true);
  assert.equal(organizationSeatGrantsAccess("STRIPE", "canceled"), false);
  assert.equal(organizationSeatGrantsAccess("STRIPE", "active"), true);
});

test("les sièges Team sont regroupés par prix sans facturer les sièges gratuits", () => {
  const result = teamCheckoutItems([
    { plan: { name: "Pro", priceMonthlyCents: 2_000, stripePriceMonthly: "price_pro" } },
    { plan: { name: "Pro", priceMonthlyCents: 2_000, stripePriceMonthly: "price_pro" } },
    { plan: { name: "Free", priceMonthlyCents: 0, stripePriceMonthly: null } },
  ]);

  assert.deepEqual(result, {
    items: [{ price: "price_pro", quantity: 2 }],
    unavailablePlans: [],
  });
});

test("un forfait payant sans prix Stripe est signalé avant de créer le paiement", () => {
  const result = teamCheckoutItems([
    { plan: { name: "Privé", priceMonthlyCents: 3_000, stripePriceMonthly: null } },
  ]);
  assert.deepEqual(result.items, []);
  assert.deepEqual(result.unavailablePlans, ["Privé"]);
});

test("seuls les états de facturation autorisés donnent les droits Team", () => {
  assert.equal(teamBillingGrantsAccess("active"), true);
  assert.equal(teamBillingGrantsAccess("trialing"), true);
  assert.equal(teamBillingGrantsAccess("past_due"), true);
  assert.equal(teamBillingGrantsAccess("pending"), false);
  assert.equal(teamBillingGrantsAccess("canceled"), false);
});

test("une équipe ne prend que des forfaits payants, publics ou à elle", () => {
  const paye = { isPublic: true, organizationId: null, priceMonthlyCents: 2000, stripePriceMonthly: "price_1" };
  assert.equal(forfaitPourSieges(paye, null), true);
  assert.equal(forfaitPourSieges({ ...paye, priceMonthlyCents: 0, stripePriceMonthly: null }, "org_a"), false);
  assert.equal(forfaitPourSieges({ ...paye, stripePriceMonthly: null }, "org_a"), false);
  assert.equal(forfaitPourSieges({ ...paye, isPublic: false }, "org_a"), false);
  const surMesure = { ...paye, isPublic: false, organizationId: "org_a" };
  assert.equal(forfaitPourSieges(surMesure, "org_a"), true);
  assert.equal(forfaitPourSieges(surMesure, "org_b"), false);
  assert.equal(forfaitPourSieges(surMesure, null), false);
});
