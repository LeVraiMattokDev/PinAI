import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl, stripe, stripeEnabled } from "@/lib/stripe";
import { langue, textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

/**
 * Ouvre le portail client Stripe : moyens de paiement, factures, changement
 * de forfait et résiliation. Tout s'y passe, rien n'est à redévelopper.
 */
export async function POST() {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });

  if (!stripeEnabled) {
    return Response.json(
      { error: t.facturation.nonConfigure },
      { status: 503 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    return Response.json(
      { error: t.facturation.aucunAbonnement },
      { status: 400 }
    );
  }

  const session = await stripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${appUrl()}/parametres`,
    // Stripe parle la langue de l'écran qui y envoie.
    locale: (await langue()) === "en" ? "en" : "fr",
  });

  return Response.json({ url: session.url });
}
