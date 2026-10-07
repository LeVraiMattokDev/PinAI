import "server-only";

import { createHash } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { journal } from "@/lib/journal";
import { createOrganizationInTransaction } from "@/lib/organizations";
import { idDuForfaitGratuit } from "@/lib/admin/forfait-gratuit";
import { appliquerDroitsPinBot } from "@/lib/pinbot/suppression";
import { teamBillingGrantsAccess, teamCheckoutItems } from "@/lib/organization-billing-rules";
import {
  abonnementDonneDroit,
  planIdApresAbonnement,
  quantitesDeSieges,
} from "@/lib/stripe-rules";

export { abonnementDonneDroit } from "@/lib/stripe-rules";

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
    select: { id: true, planId: true },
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

  // Le forfait vient d'abord des metadata posées à l'ouverture du Checkout :
  // elles survivent à l'archivage du prix, contrairement à la correspondance
  // par `price_…`, qui ne vaut plus dès qu'un tarif change en console.
  const donneDroit = abonnementDonneDroit(subscription.status);
  const metaPlanId = subscription.metadata.planId;
  const trouve = donneDroit
    ? (metaPlanId
        ? await prisma.plan.findUnique({ where: { id: metaPlanId }, select: { id: true } })
        : null)
      ?? await prisma.plan.findFirst({
        where: {
          OR: [{ stripePriceMonthly: priceId }, { stripePriceYearly: priceId }],
        },
        select: { id: true },
      })
    : null;
  // Un abonnement éteint fait retomber sur l'offre gratuite. La règle est
  // celle du reste du projet — le forfait marqué `isFree` — et non le premier
  // forfait public à 0 € par position, qui n'est pas forcément le même.
  const gratuit = donneDroit ? null : await idDuForfaitGratuit();

  const decision = planIdApresAbonnement({
    donneDroit,
    trouve: trouve?.id ?? null,
    actuel: user.planId,
    gratuit,
  });
  if (decision.conserve) {
    journal.avert(
      `Forfait conservé pour ${user.id} : le prix ${priceId} de l'abonnement ${subscription.id} ne correspond plus à aucun forfait.`,
    );
  }

  const reflet = {
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: customerId,
    stripePriceId: priceId,
    status: subscription.status,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  };

  // Stripe ne garantit pas l'ordre de livraison de ses webhooks. Les deux
  // écritures partent ensemble pour que le statut et le forfait ne puissent
  // pas refléter deux événements différents, et un événement plus ancien que
  // le reflet déjà enregistré est ignoré — sans quoi le `deleted` d'un
  // abonnement remplacé rétrograderait un compte fraîchement réabonné.
  // Un événement ignoré comme périmé ne doit rien effacer.
  let applique = false as boolean;
  await prisma.$transaction(async (tx) => {
    const existant = await tx.subscription.findUnique({
      where: { userId: user.id },
      select: { stripeSubscriptionId: true, updatedAt: true },
    });
    const perime = existant
      && existant.stripeSubscriptionId !== subscription.id
      && donneDroit === false
      && existant.updatedAt.getTime() > subscription.created * 1000;
    if (perime) {
      journal.avert(
        `Événement Stripe ignoré pour ${user.id} : l'abonnement ${subscription.id} est antérieur au reflet en place.`,
      );
      return;
    }
    await tx.subscription.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...reflet },
      update: reflet,
    });
    await tx.user.update({
      where: { id: user.id },
      // Un abonnement payé remplace un forfait attribué pour une durée :
      // l'échéance ne doit pas le faire retomber au gratuit.
      data: { planId: decision.planId, planJusqua: null },
    });
    applique = true;
  });

  // Fin effective de l'abonnement : PinBot et son ordinateur sont effacés
  // tout de suite, comme Mathys l'a demandé. Un échec de paiement n'y mène
  // pas : `past_due` donne encore droit.
  if (applique && !donneDroit) await appliquerDroitsPinBot(user.id, true);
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

/**
 * Prépare Checkout sans créer d'organisation. Celle-ci sera créée seulement
 * depuis le webhook Stripe signé, une fois le règlement confirmé.
 */
export async function createPendingOrganizationCheckoutSession(
  ownerId: string,
  input: { name: string; seats: OrganizationSeatAddition[] },
) {
  if (!stripeEnabled) throw new Error("Le paiement n'est pas encore configuré.");
  const [owner, plans] = await Promise.all([
    prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, blocked: true } }),
    prisma.plan.findMany({
      where: { id: { in: input.seats.map((seat) => seat.planId) }, isPublic: true },
      select: { id: true, name: true, priceMonthlyCents: true, stripePriceMonthly: true },
    }),
  ]);
  if (!owner || owner.blocked) throw new Error("Le compte propriétaire est introuvable ou suspendu.");
  const byId = new Map(plans.map((plan) => [plan.id, plan]));
  const selectedPlans = input.seats.flatMap((seat) => {
    const plan = byId.get(seat.planId);
    if (!plan || !Number.isInteger(seat.quantity) || seat.quantity < 1) {
      throw new Error("Un forfait choisi n'est plus disponible.");
    }
    return Array.from({ length: seat.quantity }, () => ({ plan }));
  });
  const checkout = teamCheckoutItems(selectedPlans);
  if (checkout.unavailablePlans.length) {
    throw new Error(`Paiement indisponible pour : ${checkout.unavailablePlans.join(", ")}.`);
  }
  if (!checkout.items.length) throw new Error("Aucun siège payant à régler.");

  const customer = await customerFor(ownerId);
  const pending = await prisma.pendingOrganizationCheckout.create({
    data: { ownerId, name: input.name.trim(), seats: input.seats },
    select: { id: true },
  });
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        line_items: checkout.items,
        success_url: `${appUrl()}/teams?paiement=ok`,
        cancel_url: `${appUrl()}/teams?paiement=annule`,
        billing_address_collection: "auto",
        locale: "fr",
        metadata: { pinai_pending_organization_checkout_id: pending.id },
        subscription_data: {
          metadata: { pinai_pending_organization_checkout_id: pending.id },
        },
      },
      { idempotencyKey: `pinai-pending-team-${pending.id}` },
    );
  } catch (error) {
    await prisma.pendingOrganizationCheckout.delete({ where: { id: pending.id } }).catch(() => undefined);
    journal.erreur(`Création du paiement Team impossible pour le brouillon ${pending.id}`, error);
    throw new Error("Le paiement de l'équipe n'a pas pu être préparé. Réessayez dans un instant.");
  }
  if (!session.url) {
    await stripe().checkout.sessions.expire(session.id).catch(() => undefined);
    await prisma.pendingOrganizationCheckout.delete({ where: { id: pending.id } }).catch(() => undefined);
    throw new Error("Stripe n'a pas renvoyé de lien de paiement.");
  }
  await prisma.pendingOrganizationCheckout.update({
    where: { id: pending.id },
    data: { stripeCheckoutSessionId: session.id },
  }).catch((error) => {
    // Le metadata signé suffit au webhook : le paiement reste récupérable.
    journal.erreur(`Enregistrement du Checkout Team ${pending.id} impossible`, error);
  });
  return { url: session.url };
}

/** Empêche qu'un abonnement Team orphelin soit interprété comme personnel. */
export function isOrganizationSubscription(subscription: Stripe.Subscription) {
  return Boolean(subscription.metadata.pinai_organization_id);
}

/** Matérialise exactement une fois l'équipe réglée par Checkout. */
export async function fulfillPendingOrganizationCheckout(
  session: Stripe.Checkout.Session,
  subscription: Stripe.Subscription,
) {
  const pendingId = session.metadata?.pinai_pending_organization_checkout_id;
  if (!pendingId) return null;
  if (subscription.metadata.pinai_pending_organization_checkout_id !== pendingId) {
    throw new Error("Paiement Team incohérent.");
  }
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    throw new Error("Le paiement de l'équipe n'est pas confirmé.");
  }

  const organizationId = await prisma.$transaction(async (tx) => {
    const pending = await tx.pendingOrganizationCheckout.findUnique({
      where: { id: pendingId },
      select: { ownerId: true, name: true, seats: true, status: true, organizationId: true },
    });
    if (!pending) throw new Error("Création d'équipe introuvable.");
    if (pending.organizationId) return pending.organizationId;
    const claim = await tx.pendingOrganizationCheckout.updateMany({
      where: { id: pendingId, status: "PENDING" },
      data: { status: "PROCESSING", stripeCheckoutSessionId: session.id, stripeSubscriptionId: subscription.id },
    });
    if (!claim.count) throw new Error("Création d'équipe déjà en cours.");
    if (!validSeatPurchaseItems(pending.seats)) throw new Error("Sièges d'équipe invalides.");
    const planIds = [...new Set(pending.seats.map((seat) => seat.planId))];
    const [owner, planCount] = await Promise.all([
      tx.user.findUnique({ where: { id: pending.ownerId }, select: { blocked: true } }),
      tx.plan.count({ where: { id: { in: planIds } } }),
    ]);
    if (!owner || owner.blocked) throw new Error("Le compte propriétaire est indisponible.");
    if (planCount !== planIds.length) throw new Error("Un forfait de cette équipe n'existe plus.");

    const organization = await createOrganizationInTransaction(tx, pending.ownerId, {
      name: pending.name,
      seats: pending.seats,
      billingStatus: subscription.status,
      seatBillingSource: "STRIPE",
    });
    const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
    const item = subscription.items.data[0];
    await tx.organizationBilling.update({
      where: { organizationId: organization.id },
      data: {
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        status: subscription.status,
        currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });
    await tx.pendingOrganizationCheckout.update({
      where: { id: pendingId },
      data: {
        status: "COMPLETED",
        organizationId: organization.id,
        stripeCheckoutSessionId: session.id,
        stripeSubscriptionId: subscription.id,
        completedAt: new Date(),
      },
    });
    await tx.organizationAuditEvent.create({
      data: {
        organizationId: organization.id,
        actorId: pending.ownerId,
        action: "billing.checkout_completed",
        targetType: "organization",
        targetId: organization.id,
      },
    });
    return organization.id;
  });

  return organizationId;
}

export async function markPendingOrganizationCheckoutFailed(session: Stripe.Checkout.Session) {
  const pendingId = session.metadata?.pinai_pending_organization_checkout_id;
  if (!pendingId) return false;
  await prisma.pendingOrganizationCheckout.updateMany({
    where: { id: pendingId, status: "PENDING" },
    data: { status: "FAILED", stripeCheckoutSessionId: session.id },
  });
  return true;
}

/** Ferme les anciens liens avant qu'un administrateur valide la facture. */
export async function expireOrganizationCheckoutSessions(
  organizationId: string,
  ownerId: string,
) {
  if (!stripeEnabled) return;
  const owner = await prisma.user.findUnique({
    where: { id: ownerId },
    select: { stripeCustomerId: true },
  });
  if (!owner?.stripeCustomerId) return;
  const sessions = await stripe().checkout.sessions.list({
    customer: owner.stripeCustomerId,
    status: "open",
    limit: 100,
  });
  const related = sessions.data.filter(
    (session) => session.metadata?.pinai_organization_id === organizationId,
  );
  await Promise.all(related.map((session) => stripe().checkout.sessions.expire(session.id)));
}

/** Annule d'abord la souscription Stripe afin qu'une équipe supprimée ne soit plus facturée. */
export async function cancelOrganizationSubscription(organizationId: string) {
  const billing = await prisma.organizationBilling.findUnique({
    where: { organizationId },
    select: { stripeSubscriptionId: true },
  });
  if (!billing?.stripeSubscriptionId) return;
  if (!stripeEnabled) {
    throw new Error("Impossible de supprimer cette équipe tant que Stripe n'est pas configuré.");
  }
  try {
    const subscription = await stripe().subscriptions.retrieve(billing.stripeSubscriptionId);
    if (subscription.status !== "canceled") {
      await stripe().subscriptions.cancel(subscription.id);
    }
  } catch (error) {
    journal.erreur(`Annulation Stripe de l'équipe ${organizationId} impossible`, error);
    throw new Error("La facturation de l'équipe n'a pas pu être annulée. Réessayez avant de supprimer l'équipe.");
  }
}

/** Répercute le nombre de sièges par plan dans les items de l'abonnement.
 * Les changements sont proratisés par Stripe, qui reste la source de vérité
 * de facturation. */
export type OrganizationSeatAddition = { planId: string; quantity: number };

/**
 * Une équipe validée manuellement n'a pas encore de souscription Stripe.
 * Son premier achat ultérieur crée donc une souscription qui ne contient que
 * les nouvelles places, sans refacturer celles déjà validées.
 */
export async function createOrganizationSeatAdditionCheckoutSession(
  organizationId: string,
  ownerId: string,
  additions: OrganizationSeatAddition[],
) {
  const [organization, plans] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        ownerId: true,
        owner: { select: { blocked: true } },
        billing: { select: { status: true, stripeSubscriptionId: true } },
      },
    }),
    prisma.plan.findMany({
      where: { id: { in: additions.map((addition) => addition.planId) } },
      select: { id: true, name: true, priceMonthlyCents: true, stripePriceMonthly: true },
    }),
  ]);
  if (!organization || organization.ownerId !== ownerId) throw new Error("Équipe introuvable.");
  if (organization.owner.blocked) throw new Error("Le compte propriétaire de cette équipe est suspendu.");
  if (!teamBillingGrantsAccess(organization.billing?.status)) {
    throw new Error("Finalisez d'abord le paiement actuel de l'équipe.");
  }
  if (organization.billing?.stripeSubscriptionId) {
    throw new Error("La facturation Stripe de cette équipe est déjà active.");
  }
  if (!stripeEnabled) throw new Error("Le paiement n'est pas disponible pour le moment.");

  const byId = new Map(plans.map((plan) => [plan.id, plan]));
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  for (const addition of additions) {
    const plan = byId.get(addition.planId);
    if (!plan || addition.quantity < 1) throw new Error("Un forfait choisi n'est plus disponible.");
    if (plan.priceMonthlyCents <= 0) continue;
    if (!plan.stripePriceMonthly) {
      throw new Error(`Le paiement de ${plan.name} n'est pas encore configuré.`);
    }
    lineItems.push({ price: plan.stripePriceMonthly, quantity: addition.quantity });
  }
  if (!lineItems.length) throw new Error("Aucune nouvelle place payante à acheter.");

  const purchase = await prisma.organizationSeatPurchase.create({
    data: { organizationId, requestedById: ownerId, items: additions },
    select: { id: true },
  });
  try {
    const customer = await customerFor(ownerId);
    const session = await stripe().checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        client_reference_id: organizationId,
        line_items: lineItems,
        success_url: `${appUrl()}/teams/${organizationId}?paiement=ok`,
        cancel_url: `${appUrl()}/teams/${organizationId}?paiement=annule`,
        billing_address_collection: "auto",
        locale: "fr",
        metadata: {
          pinai_organization_id: organizationId,
          pinai_seat_purchase_id: purchase.id,
        },
        subscription_data: {
          metadata: {
            pinai_organization_id: organizationId,
            pinai_seat_purchase_id: purchase.id,
          },
        },
      },
      { idempotencyKey: `pinai-team-seats-${purchase.id}` },
    );
    if (!session.url) throw new Error("Stripe n'a pas renvoyé de lien de paiement.");
    await prisma.organizationSeatPurchase.update({
      where: { id: purchase.id },
      data: { stripeCheckoutSessionId: session.id },
    });
    return { url: session.url, purchaseId: purchase.id };
  } catch (error) {
    await prisma.organizationSeatPurchase.update({
      where: { id: purchase.id },
      data: { status: "FAILED" },
    }).catch(() => undefined);
    journal.erreur(`Préparation de l'achat de sièges Team impossible pour ${organizationId}`, error);
    throw new Error("Le paiement des nouvelles places n'a pas pu être préparé. Réessayez dans un instant.");
  }
}

function validSeatPurchaseItems(value: unknown): value is OrganizationSeatAddition[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) => {
    if (!item || typeof item !== "object") return false;
    const candidate = item as Record<string, unknown>;
    return typeof candidate.planId === "string"
      && Number.isInteger(candidate.quantity)
      && Number(candidate.quantity) > 0
      && Number(candidate.quantity) <= 100;
  });
}

/** Crée les sièges une seule fois, après confirmation signée de Stripe. */
export async function fulfillOrganizationSeatPurchase(
  session: Stripe.Checkout.Session,
  subscription: Stripe.Subscription,
) {
  const purchaseId = session.metadata?.pinai_seat_purchase_id;
  if (!purchaseId) return false;
  const organizationId = session.metadata?.pinai_organization_id;
  if (!organizationId || subscription.metadata.pinai_organization_id !== organizationId) {
    throw new Error("Achat de sièges Stripe incohérent.");
  }

  return prisma.$transaction(async (tx) => {
    const purchase = await tx.organizationSeatPurchase.findUnique({
      where: { id: purchaseId },
      select: { organizationId: true, requestedById: true, items: true, status: true },
    });
    if (!purchase || purchase.organizationId !== organizationId) {
      throw new Error("Achat de sièges introuvable.");
    }
    if (purchase.status === "COMPLETED") return true;
    const claim = await tx.organizationSeatPurchase.updateMany({
      where: { id: purchaseId, status: "PENDING" },
      data: { status: "PROCESSING" },
    });
    if (!claim.count) return purchase.status === "PROCESSING";
    if (!validSeatPurchaseItems(purchase.items)) throw new Error("Achat de sièges invalide.");

    const planIds = [...new Set(purchase.items.map((item) => item.planId))];
    const planCount = await tx.plan.count({ where: { id: { in: planIds } } });
    if (planCount !== planIds.length) throw new Error("Un forfait de l'achat n'existe plus.");
    await tx.organizationSeat.createMany({
      data: purchase.items.flatMap(({ planId, quantity }) =>
        Array.from({ length: quantity }, () => ({
          organizationId,
          planId,
          billingSource: "STRIPE" as const,
        })),
      ),
    });
    await tx.organizationSeatPurchase.update({
      where: { id: purchaseId },
      data: {
        status: "COMPLETED",
        stripeCheckoutSessionId: session.id,
        stripeSubscriptionId: subscription.id,
        completedAt: new Date(),
      },
    });
    await tx.organizationAuditEvent.create({
      data: {
        organizationId,
        actorId: purchase.requestedById,
        action: "seat.purchased",
        targetType: "organization_seat_purchase",
        targetId: purchaseId,
        metadata: { seats: purchase.items },
      },
    });
    return true;
  });
}

/**
 * Facture les nouveaux sièges avant leur création locale.
 *
 * `db` reçoit la transaction qui tient le verrou d'organisation : le comptage
 * des sièges et l'écriture de la quantité chez Stripe doivent voir le même
 * état, faute de quoi deux ajouts simultanés poussent deux fois la même
 * quantité absolue et l'un des deux n'est jamais facturé.
 */
export async function chargeOrganizationSeatAdditions(
  organizationId: string,
  additions: OrganizationSeatAddition[],
  options: { allowWithoutStripe?: boolean } = {},
  db: Prisma.TransactionClient = prisma,
) {
  const [billing, currentSeats, additionPlans] = await Promise.all([
    db.organizationBilling.findUnique({
      where: { organizationId },
      select: { status: true, stripeSubscriptionId: true },
    }),
    db.organizationSeat.findMany({
      where: { organizationId, billingSource: "STRIPE" },
      select: {
        planId: true,
        plan: { select: { stripePriceMonthly: true, stripePriceYearly: true } },
      },
    }),
    db.plan.findMany({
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
  const counts = quantitesDeSieges(currentSeats, additions);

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
      where: { organizationId, billingSource: "STRIPE" }, include: { plan: { select: { id: true, stripePriceMonthly: true, stripePriceYearly: true } } },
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
