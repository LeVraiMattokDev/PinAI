import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { createOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { appUrl, customerFor, stripe, stripeEnabled } from "@/lib/stripe";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  seats: z.array(z.object({ planId: z.string().min(1), quantity: z.number().int().min(1).max(100) })).min(1).max(8),
});

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const memberships = await prisma.organizationMember.findMany({
    where: { userId },
    orderBy: { organization: { updatedAt: "desc" } },
    select: {
      role: true,
      organization: {
        select: {
          id: true, name: true,
          _count: { select: { members: true, seats: true } },
          seats: { select: { userId: true } },
        },
      },
    },
  });
  return Response.json({ organizations: memberships.map(({ role, organization }) => ({
    id: organization.id,
    name: organization.name,
    role,
    members: organization._count.members,
    seats: organization._count.seats,
    usedSeats: organization.seats.filter((seat) => seat.userId).length,
  })) });
}

/** Crée l'équipe et ouvre Checkout pour les sièges payants. */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Équipe ou sièges invalides." }, { status: 400 });
  const unique = new Map<string, number>();
  for (const seat of parsed.data.seats) unique.set(seat.planId, (unique.get(seat.planId) ?? 0) + seat.quantity);
  const plans = await prisma.plan.findMany({
    where: { id: { in: [...unique.keys()] }, isPublic: true },
    select: { id: true, stripePriceMonthly: true, priceMonthlyCents: true },
  });
  if (plans.length !== unique.size) return Response.json({ error: "Un forfait choisi n'existe plus." }, { status: 404 });
  const paid = plans.filter((plan) => plan.priceMonthlyCents > 0);
  if (paid.some((plan) => !plan.stripePriceMonthly)) {
    return Response.json({ error: "Un forfait choisi n'est pas encore disponible au paiement." }, { status: 400 });
  }
  if (paid.length && !stripeEnabled) {
    return Response.json({ error: "Le paiement n'est pas encore configuré." }, { status: 503 });
  }
  const organization = await createOrganization(userId, {
    name: parsed.data.name,
    seats: [...unique.entries()].map(([planId, quantity]) => ({ planId, quantity })),
  });
  if (!paid.length) {
    await prisma.organizationBilling.update({ where: { organizationId: organization.id }, data: { status: "active" } });
    return Response.json({ organizationId: organization.id, url: `${appUrl()}/teams/${organization.id}` });
  }
  const customer = await customerFor(userId);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: paid.map((plan) => ({ price: plan.stripePriceMonthly as string, quantity: unique.get(plan.id) ?? 0 })),
    success_url: `${appUrl()}/teams/${organization.id}?paiement=ok`,
    cancel_url: `${appUrl()}/teams/${organization.id}?paiement=annule`,
    billing_address_collection: "auto",
    locale: "fr",
    subscription_data: { metadata: { pinai_organization_id: organization.id } },
  });
  if (!session.url) return Response.json({ error: "Stripe n'a pas renvoyé d'URL de paiement." }, { status: 502 });
  return Response.json({ organizationId: organization.id, url: session.url });
}
