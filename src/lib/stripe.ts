import "server-only";

import { appUrl } from "@/lib/app-url";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { journal } from "@/lib/journal";

/**
 * Paiement par Stripe Checkout.
 *
 * Aucune donnée de carte ne transite par PinAI : Stripe héberge la page de
 * paiement et le portail de gestion d'abonnement. La source de vérité de
 * l'abonnement reste Stripe ; la table `subscriptions` n'en est qu'un reflet,
 * alimenté par les webhooks.
 */

export const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | null = null;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      "STRIPE_SECRET_KEY n'est pas défini. Le paiement est indisponible.",
    );
  }
  if (!client) client = new Stripe(key);
  return client;
}

/** URL publique, pour les redirections de retour de Stripe. */
export { appUrl };

/**
 * Identifiant client Stripe de l'utilisateur, créé au besoin. On le conserve
 * pour que les paiements successifs se rattachent au même client.
 */
export async function customerFor(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, stripeCustomerId: true },
  });
  if (!user) throw new Error("Compte introuvable.");
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const customer = await stripe().customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId: user.id },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

/** Statuts qui donnent droit au forfait. */
const ENTITLED = new Set(["active", "trialing", "past_due"]);

/**
 * Applique l'état d'un abonnement Stripe : met à jour le reflet local et le
 * forfait du compte. Appelée par les webhooks, donc idempotente.
 */
export async function applySubscription(subscription: Stripe.Subscription) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  if (!user) {
    journal.avert(`Abonnement Stripe sans compte local : client ${customerId}`);
    return;
  }

  const item = subscription.items.data[0];
  const priceId = item?.price?.id ?? "";
  const periodEnd = item?.current_period_end
    ? new Date(item.current_period_end * 1000)
    : null;

  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      stripeSubscriptionId: subscription.id,
      stripeCustomerId: customerId,
      stripePriceId: priceId,
      status: subscription.status,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    update: {
      stripeSubscriptionId: subscription.id,
      stripeCustomerId: customerId,
      stripePriceId: priceId,
      status: subscription.status,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });

  // Le forfait suit le prix payé. Un abonnement éteint fait retomber sur
  // l'offre gratuite si elle existe, sinon sur aucun forfait.
  const plan = ENTITLED.has(subscription.status)
    ? await prisma.plan.findFirst({
        where: {
          OR: [{ stripePriceMonthly: priceId }, { stripePriceYearly: priceId }],
        },
        select: { id: true },
      })
    : await prisma.plan.findFirst({
        where: { priceMonthlyCents: 0, isPublic: true },
        orderBy: { position: "asc" },
        select: { id: true },
      });

  await prisma.user.update({
    where: { id: user.id },
    data: { planId: plan?.id ?? null },
  });
}

/** Met à jour le reflet local d'un abonnement d'organisation. Les sièges
 * restent les mêmes plans Stripe que les abonnements individuels : Stripe ne
 * connaît donc ni offre Business ni produit Team. */
export async function applyOrganizationSubscription(subscription: Stripe.Subscription) {
  const organizationId = subscription.metadata.pinai_organization_id;
  if (!organizationId) return false;
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId }, select: { id: true },
  });
  if (!organization) {
    journal.avert(`Abonnement d'équipe Stripe sans organisation : ${subscription.id}`);
    return false;
  }
  const customerId = typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer.id;
  const item = subscription.items.data[0];
  await prisma.organizationBilling.upsert({
    where: { organizationId },
    create: {
      organizationId,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      status: subscription.status,
      currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    update: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      status: subscription.status,
      currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });
  return true;
}

/** Répercute le nombre de sièges par plan dans les items de l'abonnement.
 * Les changements sont proratisés par Stripe, qui reste la source de vérité
 * de facturation. */
export async function syncOrganizationSubscription(organizationId: string) {
  const billing = await prisma.organizationBilling.findUnique({
    where: { organizationId }, select: { stripeSubscriptionId: true },
  });
  if (!billing?.stripeSubscriptionId || !stripeEnabled) return;
  const [subscription, seats] = await Promise.all([
    stripe().subscriptions.retrieve(billing.stripeSubscriptionId),
    prisma.organizationSeat.findMany({
      where: { organizationId }, include: { plan: { select: { id: true, stripePriceMonthly: true, stripePriceYearly: true } } },
    }),
  ]);
  const target = new Map<string, number>();
  for (const seat of seats) target.set(seat.planId, (target.get(seat.planId) ?? 0) + 1);
  const byPrice = new Map(subscription.items.data.map((item) => [item.price.id, item]));
  const updates: Stripe.SubscriptionUpdateParams.Item[] = [];
  const seenPlans = new Set<string>();
  for (const seat of seats) {
    if (seenPlans.has(seat.planId)) continue;
    seenPlans.add(seat.planId);
    const existing = [...byPrice.values()].find((item) =>
      item.price.id === seat.plan.stripePriceMonthly || item.price.id === seat.plan.stripePriceYearly,
    );
    const quantity = target.get(seat.planId) ?? 0;
    if (existing) updates.push({ id: existing.id, quantity });
    else if (seat.plan.stripePriceMonthly) updates.push({ price: seat.plan.stripePriceMonthly, quantity });
  }
  for (const item of subscription.items.data) {
    const represented = seats.some((seat) =>
      seat.plan.stripePriceMonthly === item.price.id || seat.plan.stripePriceYearly === item.price.id,
    );
    if (!represented) updates.push({ id: item.id, deleted: true });
  }
  await stripe().subscriptions.update(subscription.id, {
    items: updates,
    proration_behavior: "create_prorations",
  });
}
