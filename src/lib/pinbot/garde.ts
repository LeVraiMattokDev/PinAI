import "server-only";

import { currentUserId } from "@/lib/auth";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { aAccesPinBot } from "@/lib/pinbot/acces-rules";
import { pinbotDe } from "@/lib/pinbot/journal";

/**
 * Le point d'entrée des routes PinBot : un compte connecté dont le forfait
 * inclut PinBot. Le droit est relu à chaque appel, pas mis en session : un
 * abonnement résilié ferme l'accès dès la fin effective, sans reconnexion.
 */
export async function gardePinBot() {
  const userId = await currentUserId();
  if (!userId) {
    return { erreur: Response.json({ error: "Non connecté." }, { status: 401 }) } as const;
  }
  const droits = await resolveUserEntitlement(userId);
  if (!aAccesPinBot(droits.plan)) {
    return {
      erreur: Response.json(
        { error: "PinBot n'est pas compris dans votre forfait." },
        { status: 403 }
      ),
    } as const;
  }
  const pinbot = await pinbotDe(userId);
  return { userId, droits, pinbot } as const;
}
