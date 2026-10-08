import "server-only";

import { currentUserId } from "@/lib/auth";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { aAccesPinBot } from "@/lib/pinbot/acces-rules";
import { pinbotDe } from "@/lib/pinbot/journal";
import { mailEnabled } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_GARDE } from "@/lib/textes/garde";

/**
 * Le point d'entrée des routes PinBot : un compte connecté dont le forfait
 * inclut PinBot. Le droit est relu à chaque appel, pas mis en session : un
 * abonnement résilié ferme l'accès dès la fin effective, sans reconnexion.
 */
export async function gardePinBot() {
  const userId = await currentUserId();
  if (!userId) {
    return { erreur: Response.json({ error: (await textesServeur(T_GARDE)).nonConnecte }, { status: 401 }) } as const;
  }
  const droits = await resolveUserEntitlement(userId);
  if (!aAccesPinBot(droits.plan)) {
    return {
      erreur: Response.json(
        { error: (await textesServeur(T_GARDE)).horsForfait },
        { status: 403 }
      ),
    } as const;
  }
  const pinbot = await pinbotDe(userId);
  return { userId, droits, pinbot } as const;
}

/**
 * La même borne que le chat : une adresse non confirmée ne prouve rien, et
 * c'est par là qu'on ouvrirait des comptes en série pour se servir d'un
 * navigateur gratuit qui sort avec l'adresse du serveur. Sans envoi d'e-mails
 * configuré, personne ne pourrait confirmer : la borne tombe.
 */
export async function adresseNonConfirmee(userId: string): Promise<Response | null> {
  if (!mailEnabled) return null;
  const reglages = await prisma.userSettings.findUnique({
    where: { userId },
    select: { emailVerified: true },
  });
  if (reglages?.emailVerified) return null;
  return Response.json(
    {
      error: (await textesServeur(T_GARDE)).adresseNonConfirmee,
      code: "EMAIL_NON_CONFIRME",
    },
    { status: 403 }
  );
}
