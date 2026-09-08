import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { assignSeat, auditOrganization, OrganizationAccessError, requireOrganizationRole, unassignSeat } from "@/lib/organizations";
import { addOrganizationSeats, OrganizationBillingSyncError, removeOrganizationSeat } from "@/lib/organization-seats";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), planId: z.string().min(1), quantity: z.number().int().min(1).max(100) }),
  z.object({ action: z.literal("remove"), seatId: z.string().min(1) }),
  z.object({ action: z.literal("assign"), seatId: z.string().min(1), userId: z.string().min(1) }),
  z.object({ action: z.literal("unassign"), seatId: z.string().min(1) }),
]);

export async function POST(request: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Action de siège invalide." }, { status: 400 });
  const { id } = await params;
  try {
    if (parsed.data.action === "assign") {
      await assignSeat(id, parsed.data.seatId, parsed.data.userId, userId);
    } else if (parsed.data.action === "unassign") {
      await unassignSeat(id, parsed.data.seatId, userId);
    } else {
      await requireOrganizationRole(id, userId, "ADMIN");
      if (parsed.data.action === "add") {
        const plan = await prisma.plan.findFirst({
          where: {
            id: parsed.data.planId,
            isPublic: true,
            OR: [{ priceMonthlyCents: 0 }, { stripePriceMonthly: { not: null } }],
          },
          select: { id: true },
        });
        if (!plan) return Response.json({ error: "Ce forfait n'est pas disponible pour les équipes." }, { status: 404 });
        await addOrganizationSeats(id, plan.id, parsed.data.quantity);
        await auditOrganization(id, userId, "seat.added", { type: "plan", id: plan.id, metadata: { quantity: parsed.data.quantity } });
      } else {
        const seat = await removeOrganizationSeat(id, parsed.data.seatId);
        await auditOrganization(id, userId, "seat.removed", { type: "seat", id: seat.id });
      }
    }
    return Response.json({ ok: true });
  } catch (error) {
    const status = error instanceof OrganizationAccessError
      ? 403
      : error instanceof OrganizationBillingSyncError
        ? 502
        : 400;
    return Response.json({ error: error instanceof Error ? error.message : "Action impossible." }, { status });
  }
}
