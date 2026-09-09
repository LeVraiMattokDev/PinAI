import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { auditOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { cancelOrganizationSubscription } from "@/lib/stripe";

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  const organization = await prisma.organization.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      createdAt: true,
      updatedAt: true,
      owner: { select: { id: true, name: true, email: true } },
      billing: {
        select: {
          status: true,
          stripeCustomerId: true,
          stripeSubscriptionId: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
        },
      },
      members: {
        orderBy: { createdAt: "asc" },
        select: {
          userId: true,
          role: true,
          createdAt: true,
          user: { select: { name: true, email: true, blocked: true } },
        },
      },
      seats: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          userId: true,
          createdAt: true,
          plan: { select: { id: true, name: true, priceMonthlyCents: true, currency: true } },
          user: { select: { name: true, email: true } },
        },
      },
      invitations: {
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, role: true, plannedSeatId: true, status: true, expiresAt: true, createdAt: true },
      },
      knowledgeDocuments: {
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          mimeType: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { chunks: true } },
        },
      },
      auditEvents: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          metadata: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });
  if (!organization) return Response.json({ error: "Équipe introuvable." }, { status: 404 });
  return Response.json({ organization });
}

export async function PATCH(request: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const parsed = z.object({ name: z.string().trim().min(2).max(100) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Nom d'équipe invalide." }, { status: 400 });
  const { id } = await params;
  const updated = await prisma.organization.updateMany({ where: { id }, data: { name: parsed.data.name } });
  if (!updated.count) return Response.json({ error: "Équipe introuvable." }, { status: 404 });
  await auditOrganization(id, guard.adminId, "organization.updated_by_admin", { type: "organization", id });
  return Response.json({ ok: true });
}

/** Suppression administrative : l'abonnement Stripe est annulé avant les données Team. */
export async function DELETE(_: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;
  const organization = await prisma.organization.findUnique({ where: { id }, select: { id: true } });
  if (!organization) return Response.json({ error: "Équipe introuvable." }, { status: 404 });
  try {
    await cancelOrganizationSubscription(id);
    await prisma.organization.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Suppression impossible." },
      { status: 502 },
    );
  }
}
