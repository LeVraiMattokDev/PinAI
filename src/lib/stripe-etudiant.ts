import "server-only";

import { journal } from "@/lib/journal";
import { stripe } from "@/lib/stripe";
import { remiseValide } from "@/lib/remise";

/**
 * Le coupon Stripe qui porte la remise étudiante.
 *
 * Un coupon plutôt qu'un deuxième prix par forfait : le pourcentage vaut pour
 * tous les forfaits et les deux périodicités, il suit les renouvellements
 * (`duration: forever`), et changer de taux ne demande pas de recréer six
 * prix. La facture, elle, montre la remise en toutes lettres — ce qui vaut
 * mieux qu'un montant plus bas sans explication.
 *
 * Le pourcentage est dans l'identifiant du coupon : passer de 30 à 20 crée un
 * second coupon au lieu d'en modifier un — Stripe interdit de toute façon de
 * changer le taux d'un coupon existant, et les abonnements déjà remisés
 * gardent le leur. On ne baisse pas la remise de quelqu'un dans son dos.
 */

const prefixe = "pinai-etudiant-";

export async function couponEtudiant(
  pourcentage: number,
): Promise<string | null> {
  if (!remiseValide(pourcentage)) return null;

  const id = `${prefixe}${Math.round(pourcentage)}`;
  const s = stripe();

  const existant = await s.coupons.retrieve(id).catch(() => null);
  if (existant && existant.valid) return existant.id;

  try {
    const cree = await s.coupons.create({
      id,
      percent_off: Math.round(pourcentage),
      duration: "forever",
      name: `Tarif étudiant −${Math.round(pourcentage)} %`,
      metadata: { pinai: "etudiant" },
    });
    return cree.id;
  } catch (erreur) {
    // Sans coupon, on ne facture pas le plein tarif en silence : la route
    // appelante refuse plutôt la souscription et le dit.
    journal.erreur("Coupon étudiant impossible à créer", erreur);
    return null;
  }
}
