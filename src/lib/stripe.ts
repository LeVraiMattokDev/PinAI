import "server-only";

import Stripe from "stripe";
import { prisma } from "@/lib/prisma";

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
      "STRIPE_SECRET_KEY n'est pas défini. Le paiement est indisponible."
    );
  }
  if (!client) client = new Stripe(key);
  return client;
}

/** URL publique, pour les redirections de retour de Stripe. */
export function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.AUTH_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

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
    console.warn(`Abonnement Stripe sans compte local : client ${customerId}.`);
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
          OR: [
            { stripePriceMonthly: priceId },
            { stripePriceYearly: priceId },
          ],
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
