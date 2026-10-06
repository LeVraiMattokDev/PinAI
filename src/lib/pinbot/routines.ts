import "server-only";

import { resolveUserEntitlement } from "@/lib/entitlement";
import { prisma } from "@/lib/prisma";
import { aAccesPinBot } from "@/lib/pinbot/acces-rules";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { prochaineExecution, UNE_FOIS } from "@/lib/pinbot/routines-rules";
import { ACTIFS } from "@/lib/pinbot/taches-rules";

/**
 * Déclenche les routines arrivées à échéance.
 *
 * Chaque échéance est réclamée par une mise à jour conditionnelle sur sa
 * date : deux workers qui la voient en même temps ne la lancent qu'une fois,
 * et la prochaine date est fixée dans le même geste.
 */
export async function declencherRoutinesEchues(maintenant = new Date()) {
  const dues = await prisma.pinBotRoutine.findMany({
    where: { active: true, prochaineExecution: { lte: maintenant } },
    include: { pinbot: { select: { id: true, userId: true } } },
    orderBy: { prochaineExecution: "asc" },
    take: 50,
  });

  for (const routine of dues) {
    const unique = routine.crons.length === 1 && routine.crons[0] === UNE_FOIS;
    const suivante = unique ? null : prochaineExecution(routine.crons, routine.fuseau, maintenant);
    const reclamee = await prisma.pinBotRoutine.updateMany({
      where: { id: routine.id, prochaineExecution: routine.prochaineExecution },
      data: {
        prochaineExecution: suivante,
        derniereExecution: maintenant,
        active: suivante !== null,
      },
    });
    if (reclamee.count === 0) continue;

    const droits = await resolveUserEntitlement(routine.pinbot.userId);
    if (!aAccesPinBot(droits.plan)) {
      await ajouterEvenement(routine.pinbot.id, "routine", {
        id: routine.id,
        nom: routine.nom,
        action: "sautee",
        raison: "PinBot n'est plus compris dans votre forfait.",
      });
      continue;
    }

    // Une routine encore en cours ne s'empile pas sur elle-même : une veille
    // horaire bloquée sur un accord ne doit pas en lancer dix autres.
    const enCours = await prisma.pinBotTache.count({
      where: { routineId: routine.id, statut: { in: [...ACTIFS] } },
    });
    if (enCours > 0) {
      await ajouterEvenement(routine.pinbot.id, "routine", {
        id: routine.id,
        nom: routine.nom,
        action: "sautee",
        raison: "La précédente exécution n'est pas terminée.",
      });
      continue;
    }

    const tache = await prisma.pinBotTache.create({
      data: { pinbotId: routine.pinbot.id, declencheur: "routine", routineId: routine.id },
    });
    await ajouterEvenement(
      routine.pinbot.id,
      "routine",
      { id: routine.id, nom: routine.nom, action: "declenchee", prochaine: suivante?.toISOString() ?? null },
      tache.id
    );
  }
}
