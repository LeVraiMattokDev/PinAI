import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { assignSeat, auditOrganization, messageErreurOrganisation, OrganizationAccessError, requireOrganizationRole, unassignSeat } from "@/lib/organizations";
import { OrganizationBillingSyncError, OrganizationSeatPaymentError, purchaseOrganizationSeats, removeOrganizationSeat } from "@/lib/organization-seats";
import { prisma } from "@/lib/prisma";
import { forfaitPourSieges } from "@/lib/organization-billing-rules";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string }> };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), planId: z.string().min(1), quantity: z.number().int().min(1).max(100) }),
  z.object({
    action: z.literal("add_many"),
    seats: z.array(z.object({
      planId: z.string().min(1),
      quantity: z.number().int().min(1).max(100),
    })).min(1).max(8),
  }),
  z.object({ action: z.literal("remove"), seatId: z.string().min(1) }),
  z.object({ action: z.literal("assign"), seatId: z.string().min(1), userId: z.string().min(1) }),
  z.object({ action: z.literal("unassign"), seatId: z.string().min(1) }),
]);

export async function POST(request: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: t.equipes.actionSiege }, { status: 400 });
  const { id } = await params;
  try {
    if (parsed.data.action === "assign") {
      await assignSeat(id, parsed.data.seatId, parsed.data.userId, userId);
    } else if (parsed.data.action === "unassign") {
      await unassignSeat(id, parsed.data.seatId, userId);
    } else {
      // Ajouter ou retirer des sièges débite immédiatement la carte du
      // propriétaire. Les autres gestes financiers lui sont déjà réservés
      // (Checkout d'équipe, suppression d'équipe) : un ADMIN ne doit pas
      // pouvoir engager la dépense de quelqu'un d'autre.
      await requireOrganizationRole(id, userId, "OWNER");
      if (parsed.data.action === "add" || parsed.data.action === "add_many") {
        const additions = parsed.data.action === "add"
          ? [{ planId: parsed.data.planId, quantity: parsed.data.quantity }]
          : parsed.data.seats;
        const quantities = new Map<string, number>();
        for (const addition of additions) {
          quantities.set(addition.planId, (quantities.get(addition.planId) ?? 0) + addition.quantity);
        }
        if ([...quantities.values()].reduce((total, value) => total + value, 0) > 100) {
          return Response.json({ error: t.equipes.maxSieges }, { status: 400 });
        }
        const plans = (
          await prisma.plan.findMany({
            where: { id: { in: [...quantities.keys()] } },
            select: { id: true, isPublic: true, organizationId: true, priceMonthlyCents: true, stripePriceMonthly: true },
          })
        ).filter((plan) => forfaitPourSieges(plan, id));
        if (plans.length !== quantities.size) {
          return Response.json({ error: t.equipes.forfaitEquipe }, { status: 404 });
        }
        const normalized = [...quantities.entries()].map(([planId, quantity]) => ({ planId, quantity }));
        const organization = await prisma.organization.findUnique({
          where: { id },
          select: { ownerId: true },
        });
        if (!organization) {
          return Response.json({ error: t.equipes.introuvable }, { status: 404 });
        }
        const purchase = await purchaseOrganizationSeats(id, organization.ownerId, normalized);
        await auditOrganization(id, userId, purchase.checkoutUrl ? "seat.purchase_started" : "seat.added", {
          type: "organization",
          id,
          metadata: {
            seats: normalized,
            awaitingPayment: Boolean(purchase.checkoutUrl),
          },
        });
        if (purchase.checkoutUrl) {
          return Response.json({
            ok: true,
            url: purchase.checkoutUrl,
            paymentRequired: true,
          });
        }
      } else {
        const seat = await removeOrganizationSeat(id, parsed.data.seatId);
        await auditOrganization(id, userId, "seat.removed", { type: "seat", id: seat.id });
      }
    }
    return Response.json({ ok: true });
  } catch (error) {
    const status = error instanceof OrganizationAccessError
      ? 403
      : error instanceof OrganizationSeatPaymentError
        ? 402
      : error instanceof OrganizationBillingSyncError
        ? 502
        : 400;
    return Response.json({ error: messageErreurOrganisation(error, t.equipes.actionImpossible) }, { status });
  }
}
