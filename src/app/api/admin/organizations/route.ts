import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { createOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { forfaitPourSieges } from "@/lib/organization-billing-rules";
import { createPendingOrganizationCheckoutSession, stripeEnabled } from "@/lib/stripe";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email(),
  complimentary: z.boolean().optional().default(false),
  seats: z
    .array(
      z.object({
        planId: z.string().min(1),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(8),
});

/** Liste globale des équipes, réservée à la console d'administration. */
export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const now = new Date();
  const organizations = await prisma.organization.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { owner: { email: { contains: query, mode: "insensitive" } } },
            { owner: { name: { contains: query, mode: "insensitive" } } },
          ],
        }
      : undefined,
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      createdAt: true,
      updatedAt: true,
      owner: { select: { id: true, name: true, email: true } },
      billing: {
        select: {
          status: true,
          stripeSubscriptionId: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
        },
      },
      _count: {
        select: {
          members: true,
          seats: true,
          invitations: { where: { status: "PENDING", expiresAt: { gt: now } } },
          knowledgeDocuments: true,
        },
      },
      seats: { select: { userId: true } },
    },
  });

  return Response.json({
    organizations: organizations.map(({ seats, _count, ...organization }) => ({
      ...organization,
      members: _count.members,
      seats: _count.seats,
      usedSeats: seats.filter((seat) => seat.userId).length,
      pendingInvitations: _count.invitations,
      documents: _count.knowledgeDocuments,
    })),
  });
}

/**
 * Création administrative. Un admin peut explicitement offrir l'accès ;
 * sinon l'équipe n'existe qu'après le paiement Stripe du propriétaire.
 */
export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Équipe, propriétaire ou sièges invalides." }, { status: 400 });
  }

  const owner = await prisma.user.findFirst({
    where: { email: { equals: parsed.data.ownerEmail, mode: "insensitive" } },
    select: { id: true, blocked: true },
  });
  if (!owner || owner.blocked) {
    return Response.json({ error: "Le propriétaire indiqué est introuvable ou suspendu." }, { status: 404 });
  }

  const quantities = new Map<string, number>();
  for (const seat of parsed.data.seats) {
    quantities.set(seat.planId, (quantities.get(seat.planId) ?? 0) + seat.quantity);
  }
  // Même règle que pour une équipe créée par son propriétaire : forfaits
  // payants et publics, même pour une équipe offerte par l'administrateur.
  const plans = (
    await prisma.plan.findMany({ where: { id: { in: [...quantities.keys()] } }, select: { id: true, priceMonthlyCents: true, isPublic: true, organizationId: true, stripePriceMonthly: true } })
  ).filter((plan) => forfaitPourSieges(plan, null));
  if (plans.length !== quantities.size) {
    return Response.json({ error: "Un forfait sélectionné n'est pas disponible pour les équipes (forfaits payants seulement)." }, { status: 404 });
  }

  const paid = plans.some((plan) => plan.priceMonthlyCents > 0);
  const complimentary = paid && parsed.data.complimentary;
  if (paid && !complimentary && !stripeEnabled) {
    return Response.json(
      { error: "Le paiement Stripe doit être configuré avant de créer une équipe payante." },
      { status: 503 },
    );
  }

  const seats = [...quantities.entries()].map(([planId, quantity]) => ({ planId, quantity }));
  if (paid && !complimentary) {
    try {
      const checkout = await createPendingOrganizationCheckoutSession(owner.id, {
        name: parsed.data.name,
        seats,
      });
      return Response.json(
        {
          paymentRequired: true,
          paymentUrl: checkout.url,
          pending: true,
        },
        { status: 202 },
      );
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Le paiement n'a pas pu être préparé." },
        { status: 502 },
      );
    }
  }

  const organization = await createOrganization(owner.id, {
    name: parsed.data.name,
    seats,
    billingStatus: "active",
    seatBillingSource: "MANUAL",
  });
  await prisma.organizationAuditEvent.create({
    data: {
      organizationId: organization.id,
      actorId: guard.adminId,
      action: "organization.created_by_admin",
      targetType: "organization",
      targetId: organization.id,
      metadata: {
        ownerId: owner.id,
        paymentRequired: false,
        complimentary,
      },
    },
  });

  if (complimentary) {
    await prisma.organizationAuditEvent.create({
      data: {
        organizationId: organization.id,
        actorId: guard.adminId,
        action: "billing.complimentary_activated_by_admin",
        targetType: "organization",
        targetId: organization.id,
        metadata: { ownerId: owner.id },
      },
    });
  }

  return Response.json(
    {
      organizationId: organization.id,
      paymentRequired: false,
      complimentary,
    },
    { status: 201 },
  );
}
