import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { abonnementDonneDroit, appUrl, customerFor, stripe, stripeEnabled } from "@/lib/stripe";
import { offreEtudiante } from "@/lib/etudiant";
import { tarifEtudiantAccorde } from "@/lib/etudiant-demande";
import { couponEtudiant } from "@/lib/stripe-etudiant";
import { langue, textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

const schema = z.object({
  planId: z.string().min(1),
  interval: z.enum(["month", "year"]).default("month"),
  /// Demande le tarif étudiant. Le taux vient de la console, jamais du client.
  etudiant: z.boolean().optional().default(false),
});

/** Ouvre une session Stripe Checkout pour le forfait demandé. */
export async function POST(request: Request) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: t.requeteInvalide }, { status: 400 });
  }

  const plan = await prisma.plan.findFirst({
    where: { id: parsed.data.planId, isPublic: true },
  });
  if (!plan) {
    return Response.json({ error: t.facturation.forfaitIntrouvable }, { status: 404 });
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
        { error: t.facturation.etudiantFerme },
        { status: 400 },
      );
    }
    // Les deux bornes de l'offre, dites dans l'ordre où on les comprend : le
    // forfait d'abord, la périodicité ensuite.
    if (!plan.etudiantEligible) {
      return Response.json(
        {
          error: t.facturation.etudiantForfait(plan.name),
        },
        { status: 400 },
      );
    }
    if (annuel) {
      return Response.json(
        {
          error:
            t.facturation.etudiantAnnuel,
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
            t.facturation.etudiantNonAccorde,
        },
        { status: 403 },
      );
    }
  }

  if (!stripeEnabled) {
    return Response.json(
      {
        error:
          t.facturation.nonConfigureEcrire,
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
          t.facturation.dejaAbonne,
      },
      { status: 409 },
    );
  }

  const priceId = annuel ? plan.stripePriceYearly : plan.stripePriceMonthly;

  if (!priceId) {
    return Response.json(
      { error: t.facturation.periodicite },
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
            t.facturation.remiseEchec,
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
    // Stripe parle la langue de l'écran qui y envoie.
    locale: (await langue()) === "en" ? "en" : "fr",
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
      { error: t.facturation.sansUrl },
      { status: 502 }
    );
  }

  return Response.json({ url: session.url });
}
