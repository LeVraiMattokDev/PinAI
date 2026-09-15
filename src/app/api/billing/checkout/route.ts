import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { abonnementDonneDroit, appUrl, customerFor, stripe, stripeEnabled } from "@/lib/stripe";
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
  const annuel = parsed.data.interval === "year";
  if (parsed.data.etudiant) {
    const offre = await offreEtudiante();
    if (!offre.actif) {
      return Response.json(
        { error: "Le tarif étudiant n'est pas proposé en ce moment." },
        { status: 400 },
      );
    }
    // Les deux bornes de l'offre, dites dans l'ordre où on les comprend : le
    // forfait d'abord, la périodicité ensuite.
    if (!plan.etudiantEligible) {
      return Response.json(
        {
          error: `Le tarif étudiant ne s'applique pas au forfait ${plan.name}. Il vaut sur les forfaits d'entrée de gamme.`,
        },
        { status: 400 },
      );
    }
    if (annuel) {
      return Response.json(
        {
          error:
            "La remise étudiante s'applique au tarif mensuel. Le paiement à l'année a déjà sa propre réduction : c'est l'une ou l'autre.",
        },
        { status: 400 },
      );
    }
    // La remise se demande et s'accorde : la case cochée dans le navigateur
    // ne vaut rien tant qu'une demande n'a pas été acceptée — et une
    // acceptation dont les douze mois sont écoulés ne vaut pas davantage.
    if (!(await tarifEtudiantAccorde(userId))) {
      return Response.json(
        {
          error:
            "Le tarif étudiant demande une demande acceptée et en cours de validité. La vôtre est peut-être encore en examen, ou arrivée à échéance.",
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

  // Stripe accepte volontiers deux abonnements sur le même client, mais la
  // table locale n'a qu'une ligne par compte : le second écraserait le premier,
  // qui continuerait d'être prélevé sans plus apparaître nulle part.
  const existante = await prisma.subscription.findUnique({
    where: { userId },
    select: { status: true },
  });
  if (abonnementDonneDroit(existante?.status)) {
    return Response.json(
      {
        error:
          "Vous avez déjà un abonnement en cours. Changez de forfait depuis le portail de facturation.",
      },
      { status: 409 },
    );
  }

  const priceId = annuel ? plan.stripePriceYearly : plan.stripePriceMonthly;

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
        // Le forfait est retrouvé par là au retour du webhook : un prix
        // archivé en console ne correspond plus à aucune ligne `Plan`.
        planId: plan.id,
        ...(coupon ? { tarif: "etudiant" } : {}),
      },
    },
  }, {
    // Deux clics sur « Souscrire », ou la page de tarifs ouverte dans deux
    // onglets, ne doivent ouvrir qu'un seul paiement.
    idempotencyKey: `pinai-perso-${userId}-${priceId}-${coupon ?? "sans"}`,
  });

  if (!session.url) {
    return Response.json(
      { error: "Stripe n'a pas renvoyé d'URL de paiement." },
      { status: 502 }
    );
  }

  return Response.json({ url: session.url });
}
