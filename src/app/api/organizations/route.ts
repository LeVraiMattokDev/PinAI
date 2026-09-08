import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { createOrganization, listUserOrganizations } from "@/lib/organizations";
import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { createOrganizationCheckoutSession, stripeEnabled } from "@/lib/stripe";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  seats: z.array(z.object({ planId: z.string().min(1), quantity: z.number().int().min(1).max(100) })).min(1).max(8),
});

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  return Response.json({ organizations: await listUserOrganizations(userId) });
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
  try {
    const checkout = await createOrganizationCheckoutSession(organization.id, userId);
    return Response.json({ organizationId: organization.id, url: checkout.url });
  } catch (error) {
    // Sans page de paiement, l'intention de création n'a pas abouti. On ne
    // laisse donc pas une équipe fantôme dans le compte.
    await prisma.organization.delete({ where: { id: organization.id } }).catch((cleanupError) => {
      journal.erreur(`Nettoyage de l'équipe ${organization.id} impossible`, cleanupError);
    });
    return Response.json(
      { error: error instanceof Error ? error.message : "Le paiement n'a pas pu être préparé." },
      { status: 502 },
    );
  }
}
