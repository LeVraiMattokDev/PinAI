import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { currentUserId } from "@/lib/auth";
import { compteDeCredits } from "@/lib/credits";
import { RECHARGES } from "@/lib/credits-rules";
import { customerFor, stripe, stripeEnabled } from "@/lib/stripe";
import { journal } from "@/lib/journal";
import { textesServeur } from "@/lib/langue";
import { T_API_CONSOLE } from "@/lib/textes/api-console";

/**
 * Acheter des crédits API.
 *
 * Paiement unique, jamais un abonnement : les crédits sont prépayés et ne se
 * renouvellent pas tout seuls. C'est le premier `mode: "payment"` du projet,
 * et c'est le webhook qui crédite — un retour de navigateur ne prouve pas
 * qu'un paiement a abouti, il prouve seulement que quelqu'un est revenu.
 *
 * Le montant est choisi ici, dans une liste fermée, et non reçu du navigateur :
 * accepter un montant libre reviendrait à laisser le client fixer son propre
 * prix.
 */

const schema = z.object({
  centimes: z
    .number()
    .int()
    .refine((montant): montant is (typeof RECHARGES)[number] =>
      (RECHARGES as readonly number[]).includes(montant),
    ),
});

export async function POST(request: Request) {
  if (!stripeEnabled) {
    return Response.json({ error: (await textesServeur(T_API_CONSOLE)).paiementNonConfigure }, { status: 503 });
  }
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).nonConnecte }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: (await textesServeur(T_API_CONSOLE)).montantInvalide }, { status: 400 });
  }

  // Le compte est créé maintenant : le webhook doit trouver où créditer, et
  // il arrive parfois avant que l'utilisateur ne revienne sur le site.
  await compteDeCredits(userId);

  const t = await textesServeur(T_API_CONSOLE);
  try {
    const customer = await customerFor(userId);
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer,
      line_items: [
        {
          price_data: {
            currency: "eur",
            unit_amount: parsed.data.centimes,
            product_data: {
              name: t.produitNom,
              description: t.produitDescription,
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${appUrl()}/console/credits?paiement=ok`,
      cancel_url: `${appUrl()}/console/credits?paiement=annule`,
      billing_address_collection: "auto",
      locale: t.localeStripe,
      // Le webhook n'a que la session : sans ces deux clés, il ne saurait ni
      // qui créditer ni de combien.
      metadata: { pinai_credit_userId: userId, pinai_credit_centimes: String(parsed.data.centimes) },
    });
    if (!session.url) throw new Error("Stripe n'a pas rendu d'adresse de paiement.");
    return Response.json({ url: session.url });
  } catch (error) {
    journal.erreur("Recharge de crédits impossible", error);
    return Response.json(
      { error: t.paiementEchec },
      { status: 502 },
    );
  }
}
