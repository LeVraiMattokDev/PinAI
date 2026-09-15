import "server-only";

import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { stripe, stripeEnabled } from "@/lib/stripe";

/**
 * Report des forfaits de la console vers Stripe.
 *
 * Créer un forfait dans la console crée le produit et les prix chez Stripe,
 * et range les identifiants obtenus dans la base. Personne n'a plus à faire
 * l'aller-retour à la main, ni à recopier un `price_…`.
 *
 * Deux contraintes de Stripe commandent la logique :
 *
 *   1. Un prix est immuable. Changer un montant ne se fait pas : il faut créer
 *      un nouveau prix et archiver l'ancien. Les abonnements déjà en cours
 *      restent sur l'ancien, ce qui est le comportement voulu — on ne change
 *      pas le tarif de quelqu'un dans son dos.
 *   2. Un produit, lui, se modifie. Renommer un forfait renomme le produit.
 *
 * Un échec côté Stripe n'empêche jamais l'enregistrement du forfait : la
 * console reste utilisable si la clé manque ou si Stripe est indisponible, et
 * la synchronisation se rejoue plus tard.
 */

export type EtatStripe =
  | { etat: "inactif"; message: string }
  | { etat: "gratuit"; message: string }
  | { etat: "ok"; message: string }
  | { etat: "echec"; message: string };

/** Le prix annuel est saisi par mois : Stripe, lui, encaisse l'année entière. */
const CENTIMES_PAR_AN = 12;

type Cible = {
  montant: number;
  intervalle: "month" | "year";
};

/**
 * Renvoie l'identifiant d'un prix qui correspond exactement à la cible, en
 * réutilisant l'existant quand il convient déjà. Sinon il en crée un et
 * archive le précédent : c'est la seule façon de « modifier » un prix Stripe.
 */
async function prixCourant(
  produit: string,
  ancien: string | null,
  devise: string,
  cible: Cible | null
): Promise<string | null> {
  const s = stripe();

  if (ancien) {
    const precedent = await s.prices.retrieve(ancien).catch(() => null);

    if (
      precedent &&
      cible &&
      precedent.active &&
      precedent.unit_amount === cible.montant &&
      precedent.currency === devise.toLowerCase() &&
      precedent.recurring?.interval === cible.intervalle &&
      precedent.product === produit
    ) {
      return ancien;
    }

    // Archiver plutôt que supprimer : Stripe interdit la suppression d'un prix
    // dès qu'il a servi, et les abonnements en cours doivent survivre.
    if (precedent?.active) {
      await s.prices.update(ancien, { active: false }).catch(() => null);
    }
  }

  if (!cible) return null;

  const cree = await s.prices.create({
    product: produit,
    unit_amount: cible.montant,
    currency: devise.toLowerCase(),
    recurring: { interval: cible.intervalle },
  });
  return cree.id;
}

export async function synchroniserForfait(id: string): Promise<EtatStripe> {
  if (!stripeEnabled) {
    return {
      etat: "inactif",
      message:
        "STRIPE_SECRET_KEY n'est pas renseignée : le forfait est enregistré, mais pas encore achetable.",
    };
  }

  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan) return { etat: "echec", message: "Forfait introuvable." };

  const s = stripe();
  const mensuel = plan.priceMonthlyCents > 0 ? plan.priceMonthlyCents : 0;
  const annuel = plan.priceYearlyCents ?? 0;

  try {
    // Un forfait gratuit n'a rien à faire chez Stripe. S'il y était, on retire
    // ses prix de la vente : sans cela, un ancien lien de paiement resterait
    // valable pour un forfait devenu gratuit.
    if (mensuel === 0 && annuel === 0) {
      if (plan.stripePriceMonthly || plan.stripePriceYearly) {
        await prixCourant(
          plan.stripeProductId ?? "",
          plan.stripePriceMonthly,
          plan.currency,
          null
        );
        await prixCourant(
          plan.stripeProductId ?? "",
          plan.stripePriceYearly,
          plan.currency,
          null
        );
        await prisma.plan.update({
          where: { id },
          data: { stripePriceMonthly: null, stripePriceYearly: null },
        });
      }
      if (plan.stripeProductId) {
        await s.products
          .update(plan.stripeProductId, { active: false })
          .catch(() => null);
      }
      return {
        etat: "gratuit",
        message: "Forfait gratuit : rien à vendre, aucun prix Stripe créé.",
      };
    }

    // Le produit porte le nom public. Un forfait renommé se renomme aussi chez
    // Stripe, pour que les factures restent lisibles.
    let produit = plan.stripeProductId;
    if (produit) {
      const existant = await s.products
        .update(produit, {
          name: plan.name,
          description: plan.tagline ?? undefined,
          active: true,
        })
        // Seul un produit réellement disparu justifie d'en recréer un. Un 429
        // ou une coupure réseau doivent remonter : les confondre créait un
        // second produit du même nom, l'ancien gardant ses abonnements.
        .catch((error: unknown) => {
          if ((error as { statusCode?: number })?.statusCode === 404) return null;
          journal.erreur(`Mise à jour du produit Stripe ${produit} impossible`, error);
          throw error;
        });
      if (!existant) produit = null;
    }
    if (!produit) {
      const cree = await s.products.create({
        name: plan.name,
        description: plan.tagline ?? undefined,
        metadata: { pinai_plan: plan.slug },
      });
      produit = cree.id;
    }

    const idMensuel = await prixCourant(
      produit,
      plan.stripePriceMonthly,
      plan.currency,
      mensuel > 0 ? { montant: mensuel, intervalle: "month" } : null
    );
    const idAnnuel = await prixCourant(
      produit,
      plan.stripePriceYearly,
      plan.currency,
      annuel > 0
        ? { montant: annuel * CENTIMES_PAR_AN, intervalle: "year" }
        : null
    );

    await prisma.plan.update({
      where: { id },
      data: {
        stripeProductId: produit,
        stripePriceMonthly: idMensuel,
        stripePriceYearly: idAnnuel,
      },
    });

    const quoi = [
      idMensuel ? "prix mensuel" : null,
      idAnnuel ? "prix annuel" : null,
    ].filter(Boolean);
    return {
      etat: "ok",
      message: `Stripe à jour : produit et ${quoi.join(" et ")} en ${plan.currency}.`,
    };
  } catch (error) {
    // Le forfait est déjà enregistré : on rapporte l'échec sans le perdre.
    const detail =
      error instanceof Error ? error.message : "erreur Stripe inconnue";
    return {
      etat: "echec",
      message: `Le forfait est enregistré, mais Stripe a refusé : ${detail}`,
    };
  }
}
