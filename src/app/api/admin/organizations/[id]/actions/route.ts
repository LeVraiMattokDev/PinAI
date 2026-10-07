import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { appUrl } from "@/lib/app-url";
import { sendOrganizationInvitation } from "@/lib/mail";
import {
  auditOrganization,
  hashSecret,
  invitationToken,
  normalizeTeamEmail,
} from "@/lib/organizations";
import { OrganizationBillingSyncError, OrganizationSeatPaymentError, purchaseOrganizationSeats, removeOrganizationSeat } from "@/lib/organization-seats";
import { prisma } from "@/lib/prisma";
import { forfaitPourSieges } from "@/lib/organization-billing-rules";
import { createOrganizationCheckoutSession, expireOrganizationCheckoutSessions } from "@/lib/stripe";

type Context = { params: Promise<{ id: string }> };

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("member.role"), userId: z.string().min(1), role: z.enum(["ADMIN", "MEMBER"]) }),
  z.object({ action: z.literal("member.remove"), userId: z.string().min(1) }),
  z.object({ action: z.literal("seat.add"), planId: z.string().min(1), quantity: z.number().int().min(1).max(100), complimentary: z.boolean().optional().default(false) }),
  z.object({ action: z.literal("seat.add_many"), seats: z.array(z.object({ planId: z.string().min(1), quantity: z.number().int().min(1).max(100) })).min(1).max(8), complimentary: z.boolean().optional().default(false) }),
  z.object({ action: z.literal("seat.remove"), seatId: z.string().min(1) }),
  z.object({ action: z.literal("seat.assign"), seatId: z.string().min(1), userId: z.string().min(1) }),
  z.object({ action: z.literal("seat.unassign"), seatId: z.string().min(1) }),
  z.object({ action: z.literal("invitation.create"), email: z.string().email(), role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"), seatId: z.string().min(1).nullable().optional() }),
  z.object({ action: z.literal("invitation.revoke"), invitationId: z.string().min(1) }),
  z.object({ action: z.literal("knowledge.delete"), documentId: z.string().min(1) }),
  z.object({ action: z.literal("billing.checkout") }),
  z.object({ action: z.literal("billing.mark_paid") }),
]);

async function existingOrganization(id: string) {
  return prisma.organization.findUnique({
    where: { id },
    select: { id: true, name: true, ownerId: true },
  });
}

export async function POST(request: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Action d'équipe invalide." }, { status: 400 });
  const { id } = await params;
  const organization = await existingOrganization(id);
  if (!organization) return Response.json({ error: "Équipe introuvable." }, { status: 404 });

  try {
    switch (parsed.data.action) {
      case "member.role": {
        const target = await prisma.organizationMember.findUnique({
          where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } },
          select: { role: true },
        });
        if (!target) return Response.json({ error: "Membre introuvable." }, { status: 404 });
        if (target.role === "OWNER") return Response.json({ error: "Le propriétaire ne peut pas être modifié ici." }, { status: 409 });
        await prisma.organizationMember.update({
          where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } },
          data: { role: parsed.data.role },
        });
        await auditOrganization(id, guard.adminId, "role.changed_by_admin", { type: "member", id: parsed.data.userId, metadata: { role: parsed.data.role } });
        break;
      }
      case "member.remove": {
        const target = await prisma.organizationMember.findUnique({
          where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } },
          select: { role: true },
        });
        if (!target) return Response.json({ error: "Membre introuvable." }, { status: 404 });
        if (target.role === "OWNER") return Response.json({ error: "Le propriétaire ne peut pas être retiré ici." }, { status: 409 });
        await prisma.$transaction([
          prisma.organizationSeat.updateMany({ where: { organizationId: id, userId: parsed.data.userId }, data: { userId: null } }),
          prisma.organizationMember.delete({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } } }),
        ]);
        await auditOrganization(id, guard.adminId, "member.removed_by_admin", { type: "member", id: parsed.data.userId });
        break;
      }
      case "seat.add_many": {
        const quantities = new Map<string, number>();
        for (const addition of parsed.data.seats) {
          quantities.set(addition.planId, (quantities.get(addition.planId) ?? 0) + addition.quantity);
        }
        const total = [...quantities.values()].reduce((sum, value) => sum + value, 0);
        if (total > 100) {
          return Response.json({ error: "Vous pouvez ajouter au maximum 100 sièges à la fois." }, { status: 400 });
        }
        const available = (
          await prisma.plan.findMany({ where: { id: { in: [...quantities.keys()] } }, select: { id: true, priceMonthlyCents: true, isPublic: true, organizationId: true, stripePriceMonthly: true } })
        ).filter((plan) => forfaitPourSieges(plan, id));
        if (available.length !== quantities.size) {
          return Response.json({ error: "Un forfait n'est pas disponible pour les équipes." }, { status: 404 });
        }
        const additions = [...quantities.entries()].map(([planId, quantity]) => ({ planId, quantity }));
        const purchase = await purchaseOrganizationSeats(
          id,
          organization.ownerId,
          additions,
          { complimentary: parsed.data.complimentary },
        );
        await auditOrganization(id, guard.adminId, purchase.checkoutUrl ? "seat.purchase_started_by_admin" : "seat.added_by_admin", {
          type: "organization",
          id,
          metadata: { seats: additions, awaitingPayment: Boolean(purchase.checkoutUrl) },
        });
        if (purchase.checkoutUrl) {
          return Response.json({ ok: true, url: purchase.checkoutUrl, paymentRequired: true });
        }
        break;
      }
      case "seat.add": {
        const trouve = await prisma.plan.findUnique({ where: { id: parsed.data.planId }, select: { id: true, priceMonthlyCents: true, isPublic: true, organizationId: true, stripePriceMonthly: true } });
        const plan = trouve && forfaitPourSieges(trouve, id) ? trouve : null;
        if (!plan) return Response.json({ error: "Ce forfait n'est pas disponible pour les équipes." }, { status: 404 });
        const purchase = await purchaseOrganizationSeats(
          id,
          organization.ownerId,
          [{ planId: plan.id, quantity: parsed.data.quantity }],
          { complimentary: parsed.data.complimentary },
        );
        await auditOrganization(id, guard.adminId, purchase.checkoutUrl ? "seat.purchase_started_by_admin" : "seat.added_by_admin", {
          type: "plan",
          id: plan.id,
          metadata: { quantity: parsed.data.quantity, awaitingPayment: Boolean(purchase.checkoutUrl) },
        });
        if (purchase.checkoutUrl) {
          return Response.json({ ok: true, url: purchase.checkoutUrl, paymentRequired: true });
        }
        break;
      }
      case "seat.remove": {
        const seat = await removeOrganizationSeat(id, parsed.data.seatId);
        await auditOrganization(id, guard.adminId, "seat.removed_by_admin", { type: "seat", id: seat.id });
        break;
      }
      case "seat.assign": {
        const [seat, member, anotherSeat] = await Promise.all([
          prisma.organizationSeat.findFirst({
            where: { id: parsed.data.seatId, organizationId: id },
            select: {
              id: true,
              userId: true,
              plannedInvitations: {
                where: { status: "PENDING", expiresAt: { gt: new Date() } },
                take: 1,
                select: { id: true },
              },
            },
          }),
          prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } }, select: { id: true } }),
          prisma.organizationSeat.findFirst({ where: { userId: parsed.data.userId }, select: { id: true } }),
        ]);
        if (!seat) return Response.json({ error: "Siège introuvable." }, { status: 404 });
        if (!member) return Response.json({ error: "Cette personne n'est pas membre de l'équipe." }, { status: 409 });
        if (seat.userId && seat.userId !== parsed.data.userId) return Response.json({ error: "Ce siège est déjà attribué." }, { status: 409 });
        if (seat.plannedInvitations.length && seat.userId !== parsed.data.userId) return Response.json({ error: "Ce siège est réservé par une invitation en attente." }, { status: 409 });
        if (anotherSeat && anotherSeat.id !== seat.id) return Response.json({ error: "Cette personne possède déjà un siège." }, { status: 409 });
        await prisma.organizationSeat.update({ where: { id: seat.id }, data: { userId: parsed.data.userId } });
        await auditOrganization(id, guard.adminId, "seat.assigned_by_admin", { type: "seat", id: seat.id, metadata: { userId: parsed.data.userId } });
        break;
      }
      case "seat.unassign": {
        const seat = await prisma.organizationSeat.findFirst({ where: { id: parsed.data.seatId, organizationId: id }, select: { id: true } });
        if (!seat) return Response.json({ error: "Siège introuvable." }, { status: 404 });
        await prisma.organizationSeat.update({ where: { id: seat.id }, data: { userId: null } });
        await auditOrganization(id, guard.adminId, "seat.unassigned_by_admin", { type: "seat", id: seat.id });
        break;
      }
      case "invitation.create": {
        const email = normalizeTeamEmail(parsed.data.email);
        const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (existingUser) {
          const member = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId: existingUser.id } }, select: { id: true } });
          if (member) return Response.json({ error: "Cette personne est déjà membre." }, { status: 409 });
        }
        if (parsed.data.seatId) {
          const seat = await prisma.organizationSeat.findFirst({
            where: {
              id: parsed.data.seatId,
              organizationId: id,
              userId: null,
              plannedInvitations: {
                none: {
                  status: "PENDING",
                  expiresAt: { gt: new Date() },
                  email: { not: email },
                },
              },
            },
            select: { id: true },
          });
          if (!seat) return Response.json({ error: "Le siège choisi n'est plus disponible." }, { status: 409 });
        }
        await prisma.organizationInvitation.updateMany({ where: { organizationId: id, email, status: "PENDING" }, data: { status: "REVOKED" } });
        const token = invitationToken();
        const invitation = await prisma.organizationInvitation.create({
          data: { organizationId: id, email, role: parsed.data.role, plannedSeatId: parsed.data.seatId ?? null, tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
          select: { id: true },
        });
        await sendOrganizationInvitation(email, { organizationName: organization.name, acceptUrl: `${appUrl()}/teams/invitation?token=${encodeURIComponent(token)}` });
        await auditOrganization(id, guard.adminId, "member.invited_by_admin", { type: "invitation", id: invitation.id, metadata: { email, role: parsed.data.role } });
        break;
      }
      case "invitation.revoke": {
        const invitation = await prisma.organizationInvitation.updateMany({
          where: { id: parsed.data.invitationId, organizationId: id, status: "PENDING" },
          data: { status: "REVOKED" },
        });
        if (!invitation.count) return Response.json({ error: "Invitation introuvable ou déjà fermée." }, { status: 404 });
        await auditOrganization(id, guard.adminId, "invitation.revoked_by_admin", { type: "invitation", id: parsed.data.invitationId });
        break;
      }
      case "knowledge.delete": {
        const document = await prisma.organizationKnowledgeDocument.findFirst({ where: { id: parsed.data.documentId, organizationId: id }, select: { id: true } });
        if (!document) return Response.json({ error: "Document introuvable." }, { status: 404 });
        await prisma.organizationKnowledgeDocument.delete({ where: { id: document.id } });
        await auditOrganization(id, guard.adminId, "knowledge.deleted_by_admin", { type: "knowledge_document", id: document.id });
        break;
      }
      case "billing.checkout": {
        const owner = await prisma.organization.findUnique({ where: { id }, select: { ownerId: true } });
        if (!owner) return Response.json({ error: "Équipe introuvable." }, { status: 404 });
        const checkout = await createOrganizationCheckoutSession(id, owner.ownerId);
        await auditOrganization(id, guard.adminId, "billing.checkout_created_by_admin", { type: "organization", id });
        return Response.json({ ok: true, url: checkout.url, paymentRequired: checkout.paymentRequired });
      }
      case "billing.mark_paid": {
        const billing = await prisma.organizationBilling.findUnique({
          where: { organizationId: id },
          select: { stripeSubscriptionId: true, status: true },
        });
        if (billing?.stripeSubscriptionId) {
          return Response.json({ error: "Cette équipe est déjà gérée par Stripe." }, { status: 409 });
        }
        await expireOrganizationCheckoutSessions(id, organization.ownerId);
        await prisma.$transaction([
          prisma.organizationBilling.upsert({
            where: { organizationId: id },
            create: { organizationId: id, status: "active" },
            update: { status: "active" },
          }),
          // La validation couvre les places actuelles seulement. Les places
          // achetées ensuite pourront ainsi ouvrir leur propre facturation.
          prisma.organizationSeat.updateMany({
            where: { organizationId: id },
            data: { billingSource: "MANUAL" },
          }),
        ]);
        await auditOrganization(id, guard.adminId, "billing.marked_paid_by_admin", {
          type: "organization",
          id,
          metadata: { previousStatus: billing?.status ?? null },
        });
        break;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "L'action sur l'équipe a échoué.";
    return Response.json(
      { error: message },
      { status: error instanceof OrganizationSeatPaymentError ? 402 : error instanceof OrganizationBillingSyncError ? 502 : 500 },
    );
  }

  return Response.json({ ok: true });
}
