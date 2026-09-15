import "server-only";

import { journal } from "@/lib/journal";
import { messageErreurOrganisation } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import {
  chargeOrganizationSeatAdditions,
  createOrganizationSeatAdditionCheckoutSession,
  type OrganizationSeatAddition,
  syncOrganizationSubscription,
} from "@/lib/stripe";
import { teamBillingGrantsAccess } from "@/lib/organization-billing-rules";

export class OrganizationBillingSyncError extends Error {
  constructor(message = "La facturation n'a pas pu être mise à jour. Aucun siège n'a été modifié.") {
    super(message);
    this.name = "OrganizationBillingSyncError";
  }
}

export class OrganizationSeatPaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrganizationSeatPaymentError";
  }
}

async function restoreStripeFromDatabase(organizationId: string) {
  await syncOrganizationSubscription(organizationId).catch((error) => {
    journal.erreur(
      `Restauration de la facturation Team impossible pour ${organizationId}`,
      error,
    );
  });
}

/**
 * Ajoute immédiatement les sièges d'une souscription Stripe existante, ou
 * ouvre Checkout lorsque l'équipe n'avait jusque-là qu'une facture validée
 * manuellement. Les places déjà actives ne sont jamais refacturées.
 */
export async function purchaseOrganizationSeats(
  organizationId: string,
  ownerId: string,
  additions: OrganizationSeatAddition[],
  options: { complimentary?: boolean } = {},
) {
  if (!additions.length || additions.some((addition) => !Number.isInteger(addition.quantity) || addition.quantity < 1)) {
    throw new OrganizationSeatPaymentError("Choisissez au moins une place valide.");
  }
  if (options.complimentary) {
    await addOrganizationSeats(organizationId, additions, { allowWithoutStripe: true });
    return { checkoutUrl: null, createdImmediately: true };
  }

  const [billing, plans] = await Promise.all([
    prisma.organizationBilling.findUnique({
      where: { organizationId },
      select: { status: true, stripeSubscriptionId: true },
    }),
    prisma.plan.findMany({
      where: { id: { in: additions.map((addition) => addition.planId) } },
      select: { id: true, priceMonthlyCents: true },
    }),
  ]);
  const paidPlanIds = new Set(
    plans.filter((plan) => plan.priceMonthlyCents > 0).map((plan) => plan.id),
  );
  if (plans.length !== new Set(additions.map((addition) => addition.planId)).size) {
    throw new OrganizationSeatPaymentError("Un forfait choisi n'est plus disponible.");
  }
  const paid = additions.filter((addition) => paidPlanIds.has(addition.planId));
  const free = additions.filter((addition) => !paidPlanIds.has(addition.planId));

  if (!paid.length) {
    await addOrganizationSeats(organizationId, additions, { allowWithoutStripe: true });
    return { checkoutUrl: null, createdImmediately: true };
  }
  if (billing?.stripeSubscriptionId) {
    await addOrganizationSeats(organizationId, additions);
    return { checkoutUrl: null, createdImmediately: true };
  }
  if (!teamBillingGrantsAccess(billing?.status)) {
    throw new OrganizationSeatPaymentError("Finalisez d'abord le paiement actuel de l'équipe.");
  }

  try {
    const checkout = await createOrganizationSeatAdditionCheckoutSession(
      organizationId,
      ownerId,
      paid,
    );
    if (free.length) {
      await addOrganizationSeats(organizationId, free, { allowWithoutStripe: true });
    }
    return { checkoutUrl: checkout.url, createdImmediately: false };
  } catch (error) {
    if (error instanceof OrganizationSeatPaymentError) throw error;
    throw new OrganizationSeatPaymentError(
      messageErreurOrganisation(error, "Le paiement des nouvelles places n'a pas pu être préparé."),
    );
  }
}

/**
 * Facture les ajouts payants, puis crée les sièges seulement après succès.
 * L'option hors Stripe est exclusivement réservée à la console admin.
 */
export async function addOrganizationSeats(
  organizationId: string,
  additionsOrPlanId: OrganizationSeatAddition[] | string,
  quantityOrOptions?: number | { allowWithoutStripe?: boolean },
  legacyOptions: { allowWithoutStripe?: boolean } = {},
) {
  const additions = typeof additionsOrPlanId === "string"
    ? [{ planId: additionsOrPlanId, quantity: Number(quantityOrOptions) }]
    : additionsOrPlanId;
  const options = typeof quantityOrOptions === "object" ? quantityOrOptions : legacyOptions;
  const billingSource = options.allowWithoutStripe ? "MANUAL" as const : "STRIPE" as const;

  let facture = false;
  try {
    // Stripe raisonne en quantité totale, pas en delta : le comptage des
    // sièges, l'écriture chez Stripe et la création locale doivent se suivre
    // sans qu'un autre ajout s'intercale, sinon deux requêtes concurrentes
    // poussent la même quantité absolue et l'une des deux n'est pas facturée.
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${organizationId}))`;
        await chargeOrganizationSeatAdditions(organizationId, additions, options, tx);
        facture = true;
        const created: { id: string }[] = [];
        for (const { planId, quantity } of additions) {
          for (let index = 0; index < quantity; index += 1) {
            created.push(await tx.organizationSeat.create({
              data: { organizationId, planId, billingSource },
              select: { id: true },
            }));
          }
        }
        return created;
      },
      // Le verrou et l'appel Stripe tiennent la transaction ouverte : le délai
      // par défaut de cinq secondes annulerait un paiement pourtant accepté.
      { timeout: 60_000, maxWait: 15_000 },
    );
  } catch (error) {
    if (!facture) {
      // Un échec avant l'appel Stripe peut venir du verrou ou du délai de la
      // transaction : le message Prisma correspondant ne doit pas ressortir
      // tel quel sous couvert d'erreur de paiement.
      throw new OrganizationSeatPaymentError(
        messageErreurOrganisation(error, "Le paiement immédiat a échoué."),
      );
    }
    // Stripe a déjà accepté le débit alors que la transaction est annulée. On
    // remet ses quantités sur l'état local pour ne pas facturer des sièges
    // inexistants.
    await restoreStripeFromDatabase(organizationId);
    journal.erreur(`Création locale de sièges Team impossible pour ${organizationId}`, error);
    throw new OrganizationBillingSyncError(
      "Les sièges n'ont pas pu être enregistrés. La facturation a été remise dans son état précédent.",
    );
  }
}

/** Même garantie de cohérence lors de la suppression d'un siège disponible. */
export async function removeOrganizationSeat(organizationId: string, seatId: string) {
  const now = new Date();
  const seat = await prisma.organizationSeat.findFirst({
    where: { id: seatId, organizationId },
    select: {
      id: true,
      planId: true,
      billingSource: true,
      userId: true,
      plannedInvitations: {
        where: { status: "PENDING", expiresAt: { gt: now } },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!seat) throw new Error("Siège introuvable.");
  if (seat.userId) throw new Error("Libérez ce siège avant de le supprimer.");
  if (seat.plannedInvitations.length) {
    throw new Error("Ce siège est réservé par une invitation en attente.");
  }

  await prisma.organizationSeat.delete({ where: { id: seat.id } });
  try {
    if (seat.billingSource === "STRIPE") {
      await syncOrganizationSubscription(organizationId);
    }
  } catch (error) {
    await prisma.organizationSeat.create({
      data: {
        id: seat.id,
        organizationId,
        planId: seat.planId,
        billingSource: seat.billingSource,
      },
    }).catch((rollbackError) => {
      journal.erreur(
        `Restauration du siège ${seat.id} impossible pour ${organizationId}`,
        rollbackError,
      );
    });
    await restoreStripeFromDatabase(organizationId);
    journal.erreur(`Suppression de siège Team impossible pour ${organizationId}`, error);
    throw new OrganizationBillingSyncError();
  }

  return seat;
}
