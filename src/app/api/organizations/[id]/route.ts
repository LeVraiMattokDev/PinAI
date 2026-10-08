import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { OrganizationAccessError, messageErreurOrganisation, requireOrganizationRole, auditOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { cancelOrganizationSubscription } from "@/lib/stripe";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string }> };

function error(error: unknown, defaut: string) {
  return Response.json({ error: messageErreurOrganisation(error, defaut) }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
}

export async function GET(_: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  try {
    const { id } = await params;
    const member = await requireOrganizationRole(id, userId);
    const [organization, plans] = await Promise.all([
      prisma.organization.findUnique({
        where: { id },
        select: {
        id: true, name: true, ownerId: true, updatedAt: true,
        billing: { select: { status: true, stripeSubscriptionId: true, currentPeriodEnd: true, cancelAtPeriodEnd: true } },
        members: { orderBy: { createdAt: "asc" }, select: { userId: true, role: true, user: { select: { name: true, email: true } } } },
        seats: { orderBy: { createdAt: "asc" }, select: { id: true, planId: true, userId: true, billingSource: true, plan: { select: { id: true, name: true, priceMonthlyCents: true, currency: true } }, user: { select: { name: true, email: true } } } },
        invitations: { where: { status: "PENDING", expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { id: true, email: true, role: true, plannedSeatId: true, expiresAt: true } },
        knowledgeDocuments: { orderBy: { updatedAt: "desc" }, select: { id: true, name: true, mimeType: true, status: true, createdAt: true, _count: { select: { chunks: true } } } },
        },
      }),
      prisma.plan.findMany({
        // Payants et vendables, publics ou réservés à cette équipe : la même
        // règle que forfaitPourSieges, écrite en requête.
        where: {
          priceMonthlyCents: { gt: 0 },
          stripePriceMonthly: { not: null },
          OR: [{ isPublic: true, organizationId: null }, { organizationId: id }],
        },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, priceMonthlyCents: true, currency: true },
      }),
    ]);
    if (!organization) return Response.json({ error: t.equipes.introuvable }, { status: 404 });
    return Response.json({ organization, membership: member, plans });
  } catch (cause) { return error(cause, t.equipes.actionImpossible); }
}

export async function PATCH(request: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const parsed = z.object({ name: z.string().trim().min(2).max(100) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: t.equipes.nomInvalide }, { status: 400 });
  try {
    const { id } = await params;
    await requireOrganizationRole(id, userId, "OWNER");
    const organization = await prisma.organization.update({ where: { id }, data: { name: parsed.data.name }, select: { id: true, name: true } });
    await auditOrganization(id, userId, "organization.updated", { type: "organization", id });
    return Response.json({ organization });
  } catch (cause) { return error(cause, t.equipes.actionImpossible); }
}

/** Le propriétaire peut supprimer son équipe ; les données personnelles des membres restent intactes. */
export async function DELETE(_: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  try {
    const { id } = await params;
    await requireOrganizationRole(id, userId, "OWNER");
    const organization = await prisma.organization.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!organization) return Response.json({ error: t.equipes.introuvable }, { status: 404 });
    await cancelOrganizationSubscription(id);
    await prisma.organization.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (cause) { return error(cause, t.equipes.actionImpossible); }
}
