import type Stripe from "stripe";
import {
  applyOrganizationSubscription,
  applySubscription,
  fulfillOrganizationSeatPurchase,
  fulfillPendingOrganizationCheckout,
  isOrganizationSubscription,
  isPendingOrganizationSubscription,
  markPendingOrganizationCheckoutFailed,
  stripe,
  stripeEnabled,
} from "@/lib/stripe";
import { journal } from "@/lib/journal";

/**
 * Webhooks Stripe.
 *
 * La signature est vérifiée sur le corps brut : c'est la seule preuve que la
 * requête vient bien de Stripe, cette route étant publique. Sans
 * STRIPE_WEBHOOK_SECRET, tout est refusé.
 *
 * En local :  stripe listen --forward-to localhost:3000/api/stripe/webhook
 */
export async function POST(request: Request) {
  if (!stripeEnabled) {
    return Response.json({ error: "Stripe non configuré." }, { status: 503 });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    journal.erreur("STRIPE_WEBHOOK_SECRET manquant, webhook refusé");
    return Response.json({ error: "Webhook non configuré." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "Signature absente." }, { status: 400 });
  }

  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch (error) {
    journal.erreur("Signature Stripe invalide", error);
    return Response.json({ error: "Signature invalide." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode === "subscription" && session.subscription) {
          const id =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription.id;
          const subscription = await stripe().subscriptions.retrieve(id);
          const pendingOrganizationId = await fulfillPendingOrganizationCheckout(session, subscription);
          if (pendingOrganizationId) {
            const finalized = await stripe().subscriptions.update(subscription.id, {
              metadata: {
                pinai_organization_id: pendingOrganizationId,
                // Stripe retire cette clé vide : les futurs changements de
                // souscription doivent ensuite suivre l'équipe créée.
                pinai_pending_organization_checkout_id: "",
              },
            });
            await applyOrganizationSubscription(finalized);
            break;
          }
          if (await applyOrganizationSubscription(subscription)) {
            await fulfillOrganizationSeatPurchase(session, subscription);
          } else if (!isOrganizationSubscription(subscription)) {
            await applySubscription(subscription);
          }
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        if (isPendingOrganizationSubscription(event.data.object)) break;
        if (isOrganizationSubscription(event.data.object)) {
          await applyOrganizationSubscription(event.data.object);
          break;
        }
        if (!(await applyOrganizationSubscription(event.data.object))) {
          await applySubscription(event.data.object);
        }
        break;

      case "checkout.session.expired":
        await markPendingOrganizationCheckoutFailed(event.data.object);
        break;

      default:
        // Les autres événements ne nous concernent pas : on acquitte pour que
        // Stripe cesse de les réessayer.
        break;
    }
  } catch (error) {
    // Un 500 fait réessayer Stripe, ce qui est le bon comportement en cas
    // d'indisponibilité passagère de la base.
    journal.erreur(`Traitement du webhook ${event.type} impossible`, error);
    return Response.json({ error: "Traitement impossible." }, { status: 500 });
  }

  return Response.json({ received: true });
}
