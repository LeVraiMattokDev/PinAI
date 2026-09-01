import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl, stripe, stripeEnabled } from "@/lib/stripe";

/**
 * Ouvre le portail client Stripe : moyens de paiement, factures, changement
 * de forfait et résiliation. Tout s'y passe, rien n'est à redévelopper.
 */
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  if (!stripeEnabled) {
    return Response.json(
      { error: "Le paiement n'est pas configuré sur ce serveur." },
      { status: 503 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    return Response.json(
      { error: "Aucun abonnement à gérer pour ce compte." },
      { status: 400 }
    );
  }

  const session = await stripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${appUrl()}/parametres`,
    locale: "fr",
  });

  return Response.json({ url: session.url });
}
