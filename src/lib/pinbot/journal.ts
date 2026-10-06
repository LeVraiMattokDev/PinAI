import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIFS, type StatutTache } from "@/lib/pinbot/taches-rules";

/**
 * L'écriture du fil et du journal de PinBot.
 *
 * Partagé par les routes (ce que l'utilisateur fait) et le worker (ce que le
 * bot fait). Tout événement prend un numéro dans la séquence du bot, sous
 * verrou de ligne : le flux du navigateur reprend à un numéro, et deux
 * écritures simultanées ne peuvent pas obtenir le même.
 */

type Client = Prisma.TransactionClient | typeof prisma;

/**
 * Le bot d'un compte, créé à la première visite.
 *
 * L'`upsert` de Prisma lit puis écrit : deux rendus simultanés de la première
 * visite (la page et son flux) tentaient chacun la création, et le second
 * tombait sur la contrainte d'unicité. Celui qui perd relit simplement.
 */
export async function pinbotDe(userId: string) {
  const existant = await prisma.pinBot.findUnique({ where: { userId } });
  if (existant) return existant;
  try {
    return await prisma.pinBot.create({ data: { userId } });
  } catch {
    return prisma.pinBot.findUniqueOrThrow({ where: { userId } });
  }
}

export async function ajouterEvenement(
  pinbotId: string,
  type: string,
  donnees: Record<string, unknown> = {},
  tacheId: string | null = null,
  client: Client = prisma
) {
  const ecrire = async (tx: Prisma.TransactionClient) => {
    const bot = await tx.pinBot.update({
      where: { id: pinbotId },
      data: { prochainSeq: { increment: 1 } },
      select: { prochainSeq: true },
    });
    return tx.pinBotEvenement.create({
      data: {
        pinbotId,
        seq: bot.prochainSeq - 1,
        type,
        donnees: donnees as Prisma.InputJsonValue,
        tacheId,
      },
    });
  };
  // Déjà dans une transaction : on s'y range plutôt que d'en ouvrir une autre.
  return "$transaction" in client ? client.$transaction(ecrire) : ecrire(client);
}

export async function ajouterMessage(
  pinbotId: string,
  role: "utilisateur" | "bot",
  contenu: string,
  tacheId: string | null
) {
  return prisma.$transaction(async (tx) => {
    const message = await tx.pinBotMessage.create({
      data: { pinbotId, role, contenu, tacheId },
    });
    await ajouterEvenement(
      pinbotId,
      "message",
      { id: message.id, role, contenu, createdAt: message.createdAt.toISOString() },
      tacheId,
      tx
    );
    return message;
  });
}

/** La tâche en cours ou en attente, s'il y en a une. */
export async function tacheActive(pinbotId: string) {
  return prisma.pinBotTache.findFirst({
    where: { pinbotId, statut: { in: [...ACTIFS] } },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Change le statut d'une tâche, à condition d'en tenir encore le bail. Un
 * worker qui l'aurait perdu — bail expiré et repris ailleurs — n'écrase rien.
 */
export async function passer(
  tacheId: string,
  fence: number,
  statut: StatutTache,
  extra: Prisma.PinBotTacheUpdateManyMutationInput = {}
) {
  const fin = statut === "terminee" || statut === "echouee" || statut === "annulee";
  const r = await prisma.pinBotTache.updateMany({
    where: { id: tacheId, bailFence: fence },
    data: {
      statut,
      ...(fin ? { fin: new Date() } : {}),
      // Une tâche qui attend n'a plus de worker : le bail est rendu.
      ...(statut !== "en_cours" ? { bailDe: null, bailJusqua: null } : {}),
      ...extra,
    },
  });
  return r.count === 1;
}

/** Le fil tel que le navigateur l'affiche à l'ouverture. */
export async function etatInitial(pinbotId: string) {
  const [messages, evenements, tache] = await Promise.all([
    prisma.pinBotMessage.findMany({
      where: { pinbotId },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.pinBotEvenement.findMany({
      where: { pinbotId, type: { not: "message" } },
      orderBy: { seq: "desc" },
      take: 150,
    }),
    tacheActive(pinbotId),
  ]);
  const accords = tache
    ? await prisma.pinBotAccord.findMany({ where: { tacheId: tache.id, statut: "en_attente" } })
    : [];
  return { messages: messages.reverse(), evenements: evenements.reverse(), tache, accords };
}
