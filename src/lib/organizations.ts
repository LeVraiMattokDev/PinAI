import "server-only";

import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
export { hashSecret } from "@/lib/api-key-rules";
import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";

export const TEAM_ROLES = ["OWNER", "ADMIN", "MEMBER"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export class OrganizationAccessError extends Error {
  constructor(message = "Vous n'avez pas les droits nécessaires dans cette équipe.") {
    super(message);
    this.name = "OrganizationAccessError";
  }
}

/**
 * Message d'erreur destiné au client d'une route d'équipe.
 *
 * Les erreurs de domaine sont rédigées pour l'utilisateur et lui parviennent
 * telles quelles. Une erreur Prisma, elle, nomme la table physique, la
 * contrainte violée et parfois un fragment de requête : elle part au journal,
 * où elle sert au diagnostic, et jamais au navigateur.
 */
export function messageErreurOrganisation(error: unknown, defaut = "Action impossible.") {
  if (!(error instanceof Error)) return defaut;
  if (error.name.startsWith("PrismaClient")) {
    journal.erreur("Erreur de base de données dans une route d'équipe", error);
    return defaut;
  }
  return error.message;
}

export function normalizeTeamEmail(email: string) {
  return email.trim().toLowerCase();
}

export function invitationToken() {
  return randomBytes(32).toString("base64url");
}

/** Liste légère utilisée par la page Teams et son API, sans dupliquer le tri. */
export async function listUserOrganizations(userId: string) {
  const memberships = await prisma.organizationMember.findMany({
    where: { userId },
    orderBy: { organization: { updatedAt: "desc" } },
    select: {
      role: true,
      organization: {
        select: {
          id: true,
          name: true,
          _count: { select: { members: true, seats: true } },
          seats: { select: { userId: true } },
        },
      },
    },
  });
  return memberships.map(({ role, organization }) => ({
    id: organization.id,
    name: organization.name,
    role,
    members: organization._count.members,
    seats: organization._count.seats,
    usedSeats: organization.seats.filter((seat) => seat.userId).length,
  }));
}

export async function membershipFor(organizationId: string, userId: string) {
  return prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { id: true, role: true, organizationId: true, userId: true },
  });
}

export async function requireOrganizationRole(
  organizationId: string,
  userId: string,
  minimum: "MEMBER" | "ADMIN" | "OWNER" = "MEMBER",
) {
  const membership = await membershipFor(organizationId, userId);
  if (!membership) throw new OrganizationAccessError();
  const rank: Record<TeamRole, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };
  if (rank[membership.role] < rank[minimum]) throw new OrganizationAccessError();
  return membership;
}

export async function auditOrganization(
  organizationId: string,
  actorId: string | null,
  action: string,
  target?: { type: string; id: string; metadata?: Record<string, unknown> },
) {
  // Un audit ne doit jamais faire échouer une gestion de membres valide.
  await prisma.organizationAuditEvent.create({
    data: {
      organizationId,
      actorId,
      action,
      targetType: target?.type,
      targetId: target?.id,
      metadata: target?.metadata as Prisma.InputJsonValue | undefined,
    },
  }).catch(() => undefined);
}

export type OrganizationCreationInput = {
  name: string;
  seats: { planId: string; quantity: number }[];
  billingStatus?: string;
  seatBillingSource?: "STRIPE" | "MANUAL";
};

/** Crée tous les éléments d'une équipe dans la transaction appelante. */
export async function createOrganizationInTransaction(
  tx: Prisma.TransactionClient,
  ownerId: string,
  input: OrganizationCreationInput,
) {
  const organization = await tx.organization.create({
    data: { name: input.name.trim(), ownerId },
    select: { id: true, name: true },
  });
  await tx.organizationMember.create({
    data: { organizationId: organization.id, userId: ownerId, role: "OWNER" },
  });
  await tx.organizationWorkspace.create({
    data: { organizationId: organization.id, name: "Général", isDefault: true },
  });
  await tx.organizationBilling.create({
    data: {
      organizationId: organization.id,
      status: input.billingStatus ?? "pending",
    },
  });
  const existingSeat = await tx.organizationSeat.findUnique({
    where: { userId: ownerId },
    select: { id: true },
  });
  let ownerNeedsSeat = !existingSeat;
  for (const seat of input.seats) {
    let assignedOwnerInThisPlan = false;
    if (ownerNeedsSeat && seat.quantity > 0) {
      await tx.organizationSeat.create({
        data: {
          organizationId: organization.id,
          planId: seat.planId,
          userId: ownerId,
          billingSource: input.seatBillingSource ?? "STRIPE",
        },
      });
      ownerNeedsSeat = false;
      assignedOwnerInThisPlan = true;
    }
    const remaining = seat.quantity - (assignedOwnerInThisPlan ? 1 : 0);
    if (remaining > 0) {
      await tx.organizationSeat.createMany({
        data: Array.from({ length: remaining }, () => ({
          organizationId: organization.id,
          planId: seat.planId,
          billingSource: input.seatBillingSource ?? "STRIPE",
        })),
      });
    }
  }
  await tx.organizationAuditEvent.create({
    data: { organizationId: organization.id, actorId: ownerId, action: "organization.created" },
  });
  return organization;
}

export async function createOrganization(
  ownerId: string,
  input: OrganizationCreationInput,
) {
  return prisma.$transaction((tx) => createOrganizationInTransaction(tx, ownerId, input));
}

export async function assignSeat(
  organizationId: string,
  seatId: string,
  userId: string,
  actorId: string,
) {
  await requireOrganizationRole(organizationId, actorId, "ADMIN");
  const member = await membershipFor(organizationId, userId);
  if (!member) throw new OrganizationAccessError("Cette personne n'est pas membre de l'équipe.");
  const seat = await prisma.organizationSeat.findFirst({
    where: { id: seatId, organizationId },
    select: {
      id: true,
      userId: true,
      plannedInvitations: {
        where: { status: "PENDING", expiresAt: { gt: new Date() } },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!seat) throw new OrganizationAccessError("Siège introuvable.");
  if (seat.userId && seat.userId !== userId) {
    throw new OrganizationAccessError("Ce siège est déjà attribué.");
  }
  if (seat.plannedInvitations.length && seat.userId !== userId) {
    throw new OrganizationAccessError("Ce siège est réservé par une invitation en attente.");
  }
  const other = await prisma.organizationSeat.findFirst({ where: { userId }, select: { id: true } });
  if (other && other.id !== seat.id) {
    throw new OrganizationAccessError("Cette personne possède déjà un siège.");
  }
  // L'écriture rejoue la condition qui vient d'être vérifiée : sans elle, deux
  // administrateurs attribuant le même siège libre réussissaient tous les
  // deux, et le premier bénéficiaire perdait son forfait d'équipe en silence.
  // `@@unique([userId])` garantit « une personne, un siège », jamais l'inverse.
  const claimed = await prisma.organizationSeat.updateMany({
    where: { id: seat.id, organizationId, userId: seat.userId === userId ? userId : null },
    data: { userId },
  });
  if (!claimed.count) {
    throw new OrganizationAccessError("Ce siège vient d'être attribué à quelqu'un d'autre.");
  }
  await auditOrganization(organizationId, actorId, "seat.assigned", { type: "seat", id: seat.id, metadata: { userId } });
}

export async function unassignSeat(organizationId: string, seatId: string, actorId: string) {
  await requireOrganizationRole(organizationId, actorId, "ADMIN");
  const seat = await prisma.organizationSeat.findFirst({ where: { id: seatId, organizationId }, select: { id: true } });
  if (!seat) throw new OrganizationAccessError("Siège introuvable.");
  await prisma.organizationSeat.update({ where: { id: seat.id }, data: { userId: null } });
  await auditOrganization(organizationId, actorId, "seat.unassigned", { type: "seat", id: seat.id });
}
