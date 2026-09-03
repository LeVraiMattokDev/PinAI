import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appUrl, customerFor, stripe, stripeEnabled } from "@/lib/stripe";
import { offreEtudiante } from "@/lib/etudiant";
import { tarifEtudiantAccorde } from "@/lib/etudiant-demande";
import { couponEtudiant } from "@/lib/stripe-etudiant";

const schema = z.object({
  planId: z.string().min(1),
  interval: z.enum(["month", "year"]).default("month"),
  /// Demande le tarif étudiant. Le taux vient de la console, jamais du client.
  etudiant: z.boolean().optional().default(false),
});

/** Ouvre une session Stripe Checkout pour le forfait demandé. */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const plan = await prisma.plan.findFirst({
    where: { id: parsed.data.planId, isPublic: true },
  });
  if (!plan) {
    return Response.json({ error: "Forfait introuvable." }, { status: 404 });
  }

  // Une offre gratuite ne passe pas par Stripe : on l'attribue directement.
  if (plan.priceMonthlyCents === 0 && !plan.stripePriceMonthly) {
    await prisma.user.update({
      where: { id: userId },
      data: { planId: plan.id },
    });
    return Response.json({ free: true, url: `${appUrl()}/chat` });
  }

  // ─── Tarif étudiant ──────────────────────────────────────────────────────
  // Le droit à la remise se vérifie avant tout le reste : il ne dépend pas de
  // Stripe, et « votre demande est en cours d'examen » répond mieux que
  // « le paiement n'est pas configuré » à quelqu'un qui attend une réponse.
  if (parsed.data.etudiant) {
    const offre = await offreEtudiante();
    if (!offre.actif) {
      return Response.json(
        { error: "Le tarif étudiant n'est pas proposé en ce moment." },
        { status: 400 },
      );
    }
    // La remise se demande et s'accorde : la case cochée dans le navigateur
    // ne vaut rien tant qu'une demande n'a pas été acceptée.
    if (!(await tarifEtudiantAccorde(userId))) {
      return Response.json(
        {
          error:
            "Le tarif étudiant demande une demande acceptée. La vôtre est peut-être encore en cours d'examen.",
        },
        { status: 403 },
      );
    }
  }

  if (!stripeEnabled) {
    return Response.json(
      {
        error:
          "Le paiement n'est pas encore configuré. Écrivez-nous pour souscrire.",
      },
      { status: 503 }
    );
  }

  const priceId =
    parsed.data.interval === "year"
      ? plan.stripePriceYearly
      : plan.stripePriceMonthly;

  if (!priceId) {
    return Response.json(
      { error: "Ce forfait n'est pas disponible dans cette périodicité." },
      { status: 400 }
    );
  }

  // Le taux est lu ici, pas reçu du navigateur : un client qui demanderait
  // 90 % obtient celui de la console, ou rien.
  let coupon: string | null = null;
  if (parsed.data.etudiant) {
    const offre = await offreEtudiante();
    coupon = await couponEtudiant(offre.remise);
    if (!coupon) {
      // Plutôt que d'encaisser le plein tarif à quelqu'un à qui la remise a
      // été accordée, on refuse et on le dit.
      return Response.json(
        {
          error:
            "La remise étudiante n'a pas pu être appliquée. Réessayez dans un moment.",
        },
        { status: 502 },
      );
    }
  }

  const customer = await customerFor(userId);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: priceId, quantity: 1 }],
    // Stripe rattache l'abonnement au client ; le webhook fait le reste.
    success_url: `${appUrl()}/parametres?paiement=ok`,
    cancel_url: `${appUrl()}/tarifs?paiement=annule`,
    // Stripe refuse les deux ensemble : un code promo saisi à la main
    // remplacerait la remise étudiante sans prévenir.
    ...(coupon
      ? { discounts: [{ coupon }] }
      : { allow_promotion_codes: true }),
    billing_address_collection: "auto",
    locale: "fr",
    subscription_data: {
      metadata: {
        userId,
        planId: plan.id,
        ...(coupon ? { tarif: "etudiant" } : {}),
      },
    },
  });

  if (!session.url) {
    return Response.json(
      { error: "Stripe n'a pas renvoyé d'URL de paiement." },
      { status: 502 }
    );
  }

  return Response.json({ url: session.url });
}
