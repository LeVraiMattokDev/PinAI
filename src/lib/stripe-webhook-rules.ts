/**
 * Aiguillage des webhooks Stripe.
 *
 * Ces décisions ne dépendent que des métadonnées de l'événement, jamais de la
 * base ni du réseau — elles se testent donc sans rien simuler, ce qui est la
 * raison d'être de ce fichier. `stripe.ts` porte `server-only` et ne peut pas
 * être importé par un test ; or c'est ici que se joue le chemin de l'argent,
 * et c'était jusqu'ici la seule partie de l'application sans aucun test.
 *
 * Deux clés de métadonnées gouvernent tout :
 *
 * - `pinai_organization_id` : l'abonnement appartient à une équipe.
 * - `pinai_pending_organization_checkout_id` : l'équipe n'existe pas encore,
 *   le paiement est en cours. Tant qu'elle est là, rien ne doit être appliqué.
 */

/** Ce que Stripe appelle « metadata » : des chaînes, et rien d'autre. */
type Metadonnees = Record<string, string>;

export const CLE_EQUIPE = "pinai_organization_id";
export const CLE_CHECKOUT_EN_COURS = "pinai_pending_organization_checkout_id";

/**
 * Où envoyer un `customer.subscription.*`.
 *
 * L'ordre n'est pas interchangeable. Un abonnement qui porte les deux clés est
 * un Checkout d'équipe dont la finalisation n'a pas encore eu lieu : le
 * traiter comme une équipe établie appliquerait des sièges à une équipe qui
 * n'existe pas. « En cours » l'emporte donc sur « équipe », qui l'emporte sur
 * la recherche par client.
 */
export type SuiteAbonnement =
  /** Un Checkout d'équipe est encore ouvert : on acquitte sans rien faire. */
  | "attendre"
  /** L'abonnement dit lui-même à quelle équipe il appartient. */
  | "equipe"
  /** Rattachement inconnu : chercher une équipe, et à défaut un compte. */
  | "equipe-puis-personnel";

export function suiteAbonnement(abonnement: {
  metadata: Metadonnees;
}): SuiteAbonnement {
  if (abonnement.metadata[CLE_CHECKOUT_EN_COURS]) return "attendre";
  if (abonnement.metadata[CLE_EQUIPE]) return "equipe";
  return "equipe-puis-personnel";
}

/**
 * L'abonnement qu'un `checkout.session.completed` vient de créer, s'il en
 * crée un.
 *
 * Stripe envoie ce champ tantôt comme identifiant, tantôt comme objet
 * complet, selon que la session a été développée ou non. Les paiements
 * ponctuels passent par le même événement et n'ont pas d'abonnement du tout :
 * les confondre reviendrait à ouvrir un forfait sur un achat unique.
 */
export function abonnementDuCheckout(session: {
  mode?: string | null;
  subscription?: string | { id: string } | null;
}): string | null {
  if (session.mode !== "subscription") return null;
  const abonnement = session.subscription;
  if (!abonnement) return null;
  return typeof abonnement === "string" ? abonnement : abonnement.id;
}

/**
 * Les métadonnées à écrire sur l'abonnement une fois l'équipe créée.
 *
 * La chaîne vide n'est pas une négligence : c'est la façon dont Stripe
 * supprime une clé. Omettre l'entrée la laisserait en place, et tous les
 * événements suivants retomberaient indéfiniment sur « attendre » — l'équipe
 * serait payée sans que ses sièges ne bougent jamais.
 */
export function metadonneesDeFinalisation(organizationId: string): Metadonnees {
  return {
    [CLE_EQUIPE]: organizationId,
    [CLE_CHECKOUT_EN_COURS]: "",
  };
}

export const CLE_CREDIT_COMPTE = "pinai_credit_userId";
export const CLE_CREDIT_CENTIMES = "pinai_credit_centimes";

/**
 * La recharge de crédits qu'un `checkout.session.completed` vient de payer.
 *
 * Reconnue à ses métadonnées et non à son mode : un paiement unique pourrait
 * un jour servir à autre chose, et l'absence de ces deux clés doit alors
 * laisser l'événement suivre son chemin plutôt que de créditer au hasard.
 *
 * Le montant est relu depuis les métadonnées posées par notre propre route,
 * jamais depuis `amount_total` : les deux devraient coïncider, mais seule la
 * première a été décidée par nous.
 */
export function rechargeDuCheckout(session: {
  metadata?: Metadonnees | null;
}): { userId: string; micros: number } | null {
  const userId = session.metadata?.[CLE_CREDIT_COMPTE];
  const centimes = Number(session.metadata?.[CLE_CREDIT_CENTIMES]);
  if (!userId) return null;
  if (!Number.isInteger(centimes) || centimes <= 0) return null;
  // Centimes d'euro vers micro-euros.
  return { userId, micros: centimes * 10_000 };
}
