import "server-only";

import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import {
  chargeOrganizationSeatAdditions,
  type OrganizationSeatAddition,
  syncOrganizationSubscription,
} from "@/lib/stripe";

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

  try {
    await chargeOrganizationSeatAdditions(organizationId, additions, options);
  } catch (error) {
    throw new OrganizationSeatPaymentError(
      error instanceof Error ? error.message : "Le paiement immédiat a échoué.",
    );
  }

  try {
    return await prisma.$transaction(
      additions.flatMap(({ planId, quantity }) =>
        Array.from({ length: quantity }, () =>
          prisma.organizationSeat.create({
            data: { organizationId, planId },
            select: { id: true },
          }),
        ),
      ),
    );
  } catch (error) {
    // Stripe a déjà accepté le débit. On remet immédiatement ses quantités
    // sur l'état local afin de ne pas facturer des sièges inexistants.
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
    await syncOrganizationSubscription(organizationId);
  } catch (error) {
    await prisma.organizationSeat.create({
      data: { id: seat.id, organizationId, planId: seat.planId },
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
