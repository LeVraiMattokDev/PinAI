import "server-only";

import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { syncOrganizationSubscription } from "@/lib/stripe";

export class OrganizationBillingSyncError extends Error {
  constructor(message = "La facturation n'a pas pu être mise à jour. Aucun siège n'a été modifié.") {
    super(message);
    this.name = "OrganizationBillingSyncError";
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
 * Ajoute les sièges puis synchronise Stripe. Si Stripe refuse la modification,
 * les lignes locales sont retirées et Stripe est réconcilié avec la base.
 */
export async function addOrganizationSeats(
  organizationId: string,
  planId: string,
  quantity: number,
) {
  const created = await prisma.$transaction(
    Array.from({ length: quantity }, () =>
      prisma.organizationSeat.create({
        data: { organizationId, planId },
        select: { id: true },
      }),
    ),
  );

  try {
    await syncOrganizationSubscription(organizationId);
  } catch (error) {
    await prisma.organizationSeat.deleteMany({
      where: { organizationId, id: { in: created.map((seat) => seat.id) } },
    }).catch((rollbackError) => {
      journal.erreur(
        `Annulation de l'ajout de sièges impossible pour ${organizationId}`,
        rollbackError,
      );
    });
    await restoreStripeFromDatabase(organizationId);
    journal.erreur(`Synchronisation de sièges Team impossible pour ${organizationId}`, error);
    throw new OrganizationBillingSyncError();
  }

  return created;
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
