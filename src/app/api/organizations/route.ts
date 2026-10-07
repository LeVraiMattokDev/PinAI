import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { createOrganization, listUserOrganizations } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { forfaitPourSieges } from "@/lib/organization-billing-rules";
import { createPendingOrganizationCheckoutSession, stripeEnabled } from "@/lib/stripe";

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  seats: z.array(z.object({ planId: z.string().min(1), quantity: z.number().int().min(1).max(100) })).min(1).max(8),
});

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  return Response.json({ organizations: await listUserOrganizations(userId) });
}

/** Prépare Checkout : une équipe payante n'est créée qu'après son règlement. */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Équipe ou sièges invalides." }, { status: 400 });
  const unique = new Map<string, number>();
  for (const seat of parsed.data.seats) unique.set(seat.planId, (unique.get(seat.planId) ?? 0) + seat.quantity);
  const plans = await prisma.plan.findMany({
    where: { id: { in: [...unique.keys()] } },
    select: { id: true, stripePriceMonthly: true, priceMonthlyCents: true, isPublic: true, organizationId: true },
  });
  if (plans.length !== unique.size) return Response.json({ error: "Un forfait choisi n'existe plus." }, { status: 404 });
  // Une équipe paie ses sièges : plus de siège Free, et à la création seuls
  // les forfaits publics comptent, l'équipe n'ayant pas encore d'offre propre.
  if (!plans.every((plan) => forfaitPourSieges(plan, null))) {
    return Response.json({ error: "Les équipes ne prennent que des forfaits payants." }, { status: 400 });
  }
  const paid = plans.filter((plan) => plan.priceMonthlyCents > 0);
  if (paid.some((plan) => !plan.stripePriceMonthly)) {
    return Response.json({ error: "Un forfait choisi n'est pas encore disponible au paiement." }, { status: 400 });
  }
  if (paid.length && !stripeEnabled) {
    return Response.json({ error: "Le paiement n'est pas encore configuré." }, { status: 503 });
  }
  const seats = [...unique.entries()].map(([planId, quantity]) => ({ planId, quantity }));
  if (paid.length) {
    try {
      const checkout = await createPendingOrganizationCheckoutSession(userId, {
        name: parsed.data.name,
        seats,
      });
      return Response.json({ url: checkout.url, paymentRequired: true });
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Le paiement n'a pas pu être préparé." },
        { status: 502 },
      );
    }
  }

  const organization = await createOrganization(userId, {
    name: parsed.data.name,
    seats,
    billingStatus: "active",
    seatBillingSource: "MANUAL",
  });
  return Response.json({ organizationId: organization.id, url: `/teams/${organization.id}`, paymentRequired: false });
}
