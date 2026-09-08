import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { assignSeat, auditOrganization, OrganizationAccessError, requireOrganizationRole, unassignSeat } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { syncOrganizationSubscription } from "@/lib/stripe";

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
        const plan = await prisma.plan.findFirst({ where: { id: parsed.data.planId, isPublic: true }, select: { id: true } });
        if (!plan) return Response.json({ error: "Forfait introuvable." }, { status: 404 });
        await prisma.organizationSeat.createMany({ data: Array.from({ length: parsed.data.quantity }, () => ({ organizationId: id, planId: plan.id })) });
        await auditOrganization(id, userId, "seat.added", { type: "plan", id: plan.id, metadata: { quantity: parsed.data.quantity } });
      } else {
        const seat = await prisma.organizationSeat.findFirst({ where: { id: parsed.data.seatId, organizationId: id }, select: { id: true, userId: true } });
        if (!seat) return Response.json({ error: "Siège introuvable." }, { status: 404 });
        if (seat.userId) return Response.json({ error: "Retirez d'abord ce siège de son membre." }, { status: 409 });
        await prisma.organizationSeat.delete({ where: { id: seat.id } });
        await auditOrganization(id, userId, "seat.removed", { type: "seat", id: seat.id });
      }
      await syncOrganizationSubscription(id);
    }
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Action impossible." }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
  }
}
