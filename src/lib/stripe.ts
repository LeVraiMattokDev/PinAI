import "server-only";

import { createHash } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { journal } from "@/lib/journal";
import { teamBillingGrantsAccess, teamCheckoutItems } from "@/lib/organization-billing-rules";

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

/**
 * Ouvre ou reprend le paiement d'une équipe. Cette fonction est la seule qui
 * construit les lignes Stripe : la création publique, l'espace Team et la
 * console admin utilisent donc exactement les mêmes règles.
 */
export async function createOrganizationCheckoutSession(
  organizationId: string,
  ownerId: string,
) {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      ownerId: true,
      owner: { select: { blocked: true } },
      billing: { select: { status: true, stripeSubscriptionId: true } },
      seats: {
        select: {
          plan: {
            select: {
              name: true,
              priceMonthlyCents: true,
              stripePriceMonthly: true,
            },
          },
        },
      },
    },
  });
  if (!organization || organization.ownerId !== ownerId) {
    throw new Error("Équipe introuvable.");
  }
  if (organization.owner.blocked) {
    throw new Error("Le compte propriétaire de cette équipe est suspendu.");
  }
  if (!organization.seats.length) {
    throw new Error("Ajoutez au moins un siège avant de préparer le paiement.");
  }

  const checkout = teamCheckoutItems(organization.seats);
  if (checkout.unavailablePlans.length) {
    throw new Error(
      `Paiement indisponible pour : ${checkout.unavailablePlans.join(", ")}. Configurez d'abord leur prix Stripe.`,
    );
  }
  if (!checkout.items.length) {
    await prisma.organizationBilling.update({
      where: { organizationId },
      data: { status: "active" },
    });
    return { paymentRequired: false, url: `${appUrl()}/teams/${organizationId}` };
  }
  if (!stripeEnabled) {
    throw new Error("Le paiement n'est pas encore configuré.");
  }
  if (
    organization.billing?.stripeSubscriptionId &&
    teamBillingGrantsAccess(organization.billing.status)
  ) {
    throw new Error("La facturation de cette équipe est déjà active.");
  }

  let customer: string;
  try {
    customer = await customerFor(ownerId);
  } catch (error) {
    journal.erreur(`Préparation du client Stripe Team impossible pour ${organizationId}`, error);
    throw new Error("Le paiement de l'équipe n'a pas pu être préparé. Réessayez dans un instant.");
  }
  const expectedItems = checkout.items
    .map((item) => `${item.price}:${item.quantity}`)
    .sort();
  const fingerprint = createHash("sha256")
    .update(expectedItems.join("|"))
    .digest("hex")
    .slice(0, 20);

  try {
    const sessions = await stripe().checkout.sessions.list({
      customer,
      limit: 100,
      expand: ["data.line_items"],
    });
    const organizationSessions = sessions.data.filter(
      (session) => session.metadata?.pinai_organization_id === organizationId,
    );
    for (const open of organizationSessions) {
      if (open.status !== "open") continue;
      const currentItems = (open.line_items?.data ?? [])
        .map((item) => `${item.price?.id ?? ""}:${item.quantity ?? 0}`)
        .sort();
      if (open.url && currentItems.join("|") === expectedItems.join("|")) {
        return { paymentRequired: true, url: open.url };
      }
      await stripe().checkout.sessions.expire(open.id);
    }

    const latestSessionId = organizationSessions[0]?.id ?? "initial";
    let session: Stripe.Checkout.Session;
    try {
      session = await stripe().checkout.sessions.create(
        {
          mode: "subscription",
          customer,
          client_reference_id: organization.id,
          line_items: checkout.items,
          success_url: `${appUrl()}/teams/${organization.id}?paiement=ok`,
          cancel_url: `${appUrl()}/teams/${organization.id}?paiement=annule`,
          billing_address_collection: "auto",
          locale: "fr",
          metadata: { pinai_organization_id: organization.id },
          subscription_data: { metadata: { pinai_organization_id: organization.id } },
        },
        {
          // Deux clics concurrents voient la même dernière session et Stripe
          // ne crée donc qu'un Checkout. Une session plus récente change la
          // clé, ce qui évite de ressusciter un ancien lien expiré.
          idempotencyKey: `pinai-team-${organizationId}-${fingerprint}-${latestSessionId}`,
        },
      );
    } catch (error) {
      journal.erreur(`Création du paiement Team impossible pour ${organizationId}`, error);
      throw new Error("Le paiement de l'équipe n'a pas pu être préparé. Réessayez dans un instant.");
    }
    if (!session.url) {
      await stripe().checkout.sessions.expire(session.id).catch(() => undefined);
      throw new Error("Stripe n'a pas renvoyé de lien de paiement.");
    }
    return { paymentRequired: true, url: session.url };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Le paiement de l'équipe")) {
      throw error;
    }
    journal.erreur(`Vérification du paiement Team impossible pour ${organizationId}`, error);
    throw new Error("Le paiement de l'équipe n'a pas pu être préparé. Réessayez dans un instant.");
  }
}

/** Répercute le nombre de sièges par plan dans les items de l'abonnement.
 * Les changements sont proratisés par Stripe, qui reste la source de vérité
 * de facturation. */
export type OrganizationSeatAddition = { planId: string; quantity: number };

/** Facture les nouveaux sièges avant leur création locale. */
export async function chargeOrganizationSeatAdditions(
  organizationId: string,
  additions: OrganizationSeatAddition[],
  options: { allowWithoutStripe?: boolean } = {},
) {
  const [billing, currentSeats, additionPlans] = await Promise.all([
    prisma.organizationBilling.findUnique({
      where: { organizationId },
      select: { status: true, stripeSubscriptionId: true },
    }),
    prisma.organizationSeat.findMany({
      where: { organizationId },
      select: {
        planId: true,
        plan: { select: { stripePriceMonthly: true, stripePriceYearly: true } },
      },
    }),
    prisma.plan.findMany({
      where: { id: { in: additions.map((addition) => addition.planId) } },
      select: {
        id: true,
        priceMonthlyCents: true,
        stripePriceMonthly: true,
        stripePriceYearly: true,
      },
    }),
  ]);

  const paid = additionPlans.some(
    (plan) => plan.priceMonthlyCents > 0 && additions.some(
      (addition) => addition.planId === plan.id && addition.quantity > 0,
    ),
  );
  if (!paid) return;
  if (!billing?.stripeSubscriptionId) {
    if (options.allowWithoutStripe) return;
    throw new Error(
      "Cette équipe est gérée hors Stripe. Demandez à un administrateur PinAI d'ajouter les sièges payants.",
    );
  }
  if (!teamBillingGrantsAccess(billing.status)) {
    throw new Error("Finalisez d'abord le paiement actuel de l'équipe.");
  }
  if (!stripeEnabled) throw new Error("Le paiement n'est pas disponible pour le moment.");

  const subscription = await stripe().subscriptions.retrieve(billing.stripeSubscriptionId);
  const counts = new Map<string, number>();
  for (const seat of currentSeats) {
    counts.set(seat.planId, (counts.get(seat.planId) ?? 0) + 1);
  }
  for (const addition of additions) {
    counts.set(addition.planId, (counts.get(addition.planId) ?? 0) + addition.quantity);
  }

  const knownPlans = new Map(additionPlans.map((plan) => [plan.id, plan]));
  for (const seat of currentSeats) {
    if (!knownPlans.has(seat.planId)) {
      knownPlans.set(seat.planId, {
        id: seat.planId,
        priceMonthlyCents: 0,
        stripePriceMonthly: seat.plan.stripePriceMonthly,
        stripePriceYearly: seat.plan.stripePriceYearly,
      });
    }
  }

  const updates: Stripe.SubscriptionUpdateParams.Item[] = [];
  for (const [planId, quantity] of counts) {
    const plan = knownPlans.get(planId);
    if (!plan?.stripePriceMonthly && !plan?.stripePriceYearly) continue;
    const existing = subscription.items.data.find(
      (item) => item.price.id === plan.stripePriceMonthly || item.price.id === plan.stripePriceYearly,
    );
    if (existing) updates.push({ id: existing.id, quantity });
    else if (plan.stripePriceMonthly) updates.push({ price: plan.stripePriceMonthly, quantity });
  }

  try {
    await stripe().subscriptions.update(subscription.id, {
      items: updates,
      proration_behavior: "always_invoice",
      payment_behavior: "error_if_incomplete",
    });
  } catch (error) {
    journal.erreur(`Paiement immédiat de sièges Team impossible pour ${organizationId}`, error);
    throw new Error(
      "Le paiement immédiat des nouveaux sièges a échoué. Aucun siège n'a été ajouté. Vérifiez le moyen de paiement puis réessayez.",
    );
  }
}

export async function syncOrganizationSubscription(organizationId: string) {
  const billing = await prisma.organizationBilling.findUnique({
    where: { organizationId }, select: { stripeSubscriptionId: true, status: true },
  });
  if (
    !billing?.stripeSubscriptionId ||
    !stripeEnabled ||
    !teamBillingGrantsAccess(billing.status)
  ) return;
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
