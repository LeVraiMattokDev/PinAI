/** Statuts Stripe qui donnent effectivement les droits d'un siège Team. */
const ACTIVE_TEAM_BILLING_STATUSES = new Set(["active", "trialing", "past_due"]);

export function teamBillingGrantsAccess(status: string | null | undefined) {
  return Boolean(status && ACTIVE_TEAM_BILLING_STATUSES.has(status));
}

/**
 * Un siège validé manuellement conserve ses droits indépendamment d'une
 * souscription Stripe ajoutée plus tard pour de nouvelles places.
 */
export function organizationSeatGrantsAccess(
  billingSource: "STRIPE" | "MANUAL",
  billingStatus: string | null | undefined,
) {
  return billingSource === "MANUAL" || teamBillingGrantsAccess(billingStatus);
}

type BillableSeat = {
  plan: {
    name: string;
    priceMonthlyCents: number;
    stripePriceMonthly: string | null;
  };
};

/**
 * Regroupe les sièges par prix Stripe. Les sièges gratuits restent bien des
 * sièges, mais ne deviennent jamais une ligne de facturation artificielle.
 */
export function teamCheckoutItems(seats: BillableSeat[]) {
  const quantities = new Map<string, number>();
  const unavailablePlans = new Set<string>();

  for (const seat of seats) {
    if (seat.plan.priceMonthlyCents <= 0) continue;
    if (!seat.plan.stripePriceMonthly) {
      unavailablePlans.add(seat.plan.name);
      continue;
    }
    quantities.set(
      seat.plan.stripePriceMonthly,
      (quantities.get(seat.plan.stripePriceMonthly) ?? 0) + 1,
    );
  }

  return {
    items: [...quantities.entries()].map(([price, quantity]) => ({ price, quantity })),
    unavailablePlans: [...unavailablePlans],
  };
}

/**
 * Un forfait peut-il servir aux sièges de cette équipe ?
 *
 * Seulement un forfait payant et vendable : les sièges Free n'existent
 * plus, une équipe paie ses places. Et seulement un forfait public, ou une
 * offre sur mesure réservée à cette équipe-là : l'offre négociée par une
 * équipe ne doit pas apparaître chez une autre. `organizationId` vaut nul
 * à la création d'une équipe, qui n'a pas encore d'offre propre.
 */
export function forfaitPourSieges(
  plan: { isPublic: boolean; organizationId: string | null; priceMonthlyCents: number; stripePriceMonthly: string | null },
  organizationId: string | null,
): boolean {
  if (plan.priceMonthlyCents <= 0 || !plan.stripePriceMonthly) return false;
  if (plan.organizationId) return plan.organizationId === organizationId;
  return plan.isPublic;
}
