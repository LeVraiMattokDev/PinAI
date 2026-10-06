import "server-only";

import { resolveUserEntitlement } from "@/lib/entitlement";
import { prisma } from "@/lib/prisma";
import { decisionDroits } from "@/lib/pinbot/acces-rules";
import { detruireOrdinateur } from "@/lib/pinbot/ordinateur";
import { journal } from "@/lib/journal";

/**
 * Applique aux données PinBot d'un compte ce que ses droits décident :
 * suppression immédiate à la fin d'un abonnement, après un jour de grâce
 * pour toute autre perte d'accès.
 *
 * Ne lève jamais : un webhook Stripe ne doit pas échouer parce que le
 * superviseur est injoignable. L'échec est journalisé, et le balayage du
 * worker repassera.
 */
export async function appliquerDroitsPinBot(userId: string, immediat: boolean) {
  try {
    const bot = await prisma.pinBot.findUnique({ where: { userId }, select: { id: true, sansDroitDepuis: true } });
    if (!bot) return;
    const droits = await resolveUserEntitlement(userId);
    const decision = decisionDroits(droits.plan, bot.sansDroitDepuis, new Date(), immediat);
    switch (decision.action) {
      case "rien":
        return;
      case "marquer":
        await prisma.pinBot.update({ where: { id: bot.id }, data: { sansDroitDepuis: new Date() } });
        return;
      case "lever":
        await prisma.pinBot.update({ where: { id: bot.id }, data: { sansDroitDepuis: null } });
        return;
      case "supprimer":
        await detruireOrdinateur(userId);
        if (decision.quoi === "tout") {
          // Fil, journal, tâches, accords, routines et notes partent en cascade.
          await prisma.pinBot.delete({ where: { id: bot.id } });
        } else {
          await prisma.pinBot.update({ where: { id: bot.id }, data: { sansDroitDepuis: null } });
        }
        journal.info(`PinBot : ${decision.quoi === "tout" ? "données supprimées" : "ordinateur supprimé"} pour le compte ${userId}`);
        return;
    }
  } catch (e) {
    journal.erreur(`PinBot : suppression non appliquée pour le compte ${userId}`, e);
  }
}

/** Le balayage du worker : chaque compte qui a un bot, une fois par passage. */
export async function balayerDroitsPinBot() {
  const bots = await prisma.pinBot.findMany({ select: { userId: true } });
  for (const { userId } of bots) await appliquerDroitsPinBot(userId, false);
}
