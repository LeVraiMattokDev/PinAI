import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Un seul forfait gratuit, et tout le monde dessus.
 *
 * Deux forfaits marqués « gratuit » rendraient le quota des comptes sans
 * abonnement dépendant d'un ordre de tri : on retire donc le drapeau aux
 * autres.
 *
 * Les comptes sans forfait y sont rattachés dans la foulée. Ils étaient déjà
 * traités comme tels au moment de calculer leur quota ; le faire pour de bon
 * évite qu'ils apparaissent « sans forfait » dans la console alors qu'ils
 * voient « Gratuit » dans l'application.
 */
export async function appliquerForfaitGratuit(planId: string) {
  const [autres, adoptes] = await prisma.$transaction([
    prisma.plan.updateMany({
      where: { isFree: true, id: { not: planId } },
      data: { isFree: false },
    }),
    prisma.user.updateMany({
      where: { planId: null },
      data: { planId },
    }),
  ]);

  return { demarques: autres.count, rattaches: adoptes.count };
}

/** Le forfait des comptes sans abonnement, s'il en existe un. */
export async function idDuForfaitGratuit(): Promise<string | null> {
  const plan = await prisma.plan.findFirst({
    where: { isFree: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  return plan?.id ?? null;
}
