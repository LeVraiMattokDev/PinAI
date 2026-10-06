import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { coutEstimeDeLAppel, peutPayer, sortiePourBudget } from "@/lib/budget-rules";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { complete, estimateTokens, messagePourUtilisateur, type ChatMessage } from "@/lib/llm";
import { resolvePersona } from "@/lib/personas";
import { prisma } from "@/lib/prisma";
import { aAccesPinBot } from "@/lib/pinbot/acces-rules";
import { decider } from "@/lib/pinbot/accord-rules";
import { compacter } from "@/lib/pinbot/contexte-rules";
import { ajouterEvenement, ajouterMessage, passer } from "@/lib/pinbot/journal";
import {
  executerOutilOrdinateur,
  modeOrdinateur,
  outilsOrdinateur,
  elementsDeLaPage,
} from "@/lib/pinbot/ordinateur";
import { executerOutilDeBase, outilsDeBase, type ContexteOutil, type ResultatOutil } from "@/lib/pinbot/outils";
import { FUSEAU_PAR_DEFAUT } from "@/lib/pinbot/routines-rules";
import { promptPinBot, resumeOutil } from "@/lib/pinbot/prompt-rules";
import { TOURS_MAX } from "@/lib/pinbot/taches-rules";
import type { AppelOutil } from "@/lib/tool-calls-rules";
import { quotaFor, recordUsage } from "@/lib/usage";
import { journal } from "@/lib/journal";

/**
 * La boucle de PinBot, exécutée par le worker sur une tâche dont il tient le
 * bail.
 *
 * Chaque tour : vérifier que la tâche n'a pas été arrêtée, vérifier le
 * budget, appeler le modèle, exécuter ses outils, enregistrer l'état. L'état
 * enregistré est la conversation avec le modèle elle-même : un worker qui
 * redémarre, ou une tâche qui reprend après un accord, repart exactement de
 * là, sans rejouer ce qui a déjà été fait.
 */

/** Ce que la tâche garde entre deux tours, en JSON dans `PinBotTache.etat`. */
type Etat = {
  messages: ChatMessage[];
  /** Un appel engageant suspendu en attendant l'accord de l'utilisateur. */
  appelEnAttente?: { appel: AppelOutil; accordId: string } | null;
};

/** Sortie demandée au modèle par tour, réduite si le budget ne la couvre plus. */
const SORTIE_PAR_TOUR = 4_096;

/** Messages du fil repris dans le contexte d'une nouvelle tâche. */
const HISTORIQUE = 30;

function lireArgs(appel: AppelOutil): Record<string, unknown> {
  try {
    const v = JSON.parse(appel.function.arguments || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

function resume(texte: string, n = 300) {
  const t = texte.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

export async function executerTache(tacheId: string, fence: number, signal: AbortSignal) {
  const tache = await prisma.pinBotTache.findUnique({
    where: { id: tacheId },
    include: { pinbot: true },
  });
  if (!tache || tache.bailFence !== fence) return;
  const { pinbot } = tache;
  const userId = pinbot.userId;

  const echouer = async (message: string) => {
    await ajouterMessage(pinbot.id, "bot", message, tacheId);
    await passer(tacheId, fence, "echouee", { erreur: message });
    await ajouterEvenement(pinbot.id, "tache", { statut: "echouee", message }, tacheId);
  };

  const droits = await resolveUserEntitlement(userId);
  if (!aAccesPinBot(droits.plan)) {
    await echouer("PinBot n'est plus compris dans votre forfait : la tâche n'a pas été lancée.");
    return;
  }

  const persona = await resolvePersona(pinbot.personaId, droits.planId);
  const mode = await modeOrdinateur(userId, droits.plan, persona.vision);
  const outils = [
    ...outilsDeBase({ web: persona.llmProvider === "openrouter" }),
    ...outilsOrdinateur(mode),
  ];
  const ctx: ContexteOutil = { userId, pinbotId: pinbot.id, tacheId, persona };

  const routine = tache.routineId
    ? await prisma.pinBotRoutine.findUnique({ where: { id: tache.routineId } })
    : null;

  const etat: Etat = (tache.etat as unknown as Etat | null) ?? { messages: [] };
  if (etat.messages.length === 0) {
    const [notes, historique] = await Promise.all([
      prisma.pinBotNote.findMany({ where: { pinbotId: pinbot.id }, orderBy: { createdAt: "asc" } }),
      prisma.pinBotMessage.findMany({
        where: { pinbotId: pinbot.id, tacheId: { not: null } },
        orderBy: { createdAt: "desc" },
        take: HISTORIQUE,
      }),
    ]);
    etat.messages.push({
      role: "system",
      content: promptPinBot({
        nom: pinbot.nom,
        identite: persona.identity,
        consignesUtilisateur: pinbot.consignes,
        notes,
        ordinateur: mode,
        maintenant: new Date(),
        fuseau: FUSEAU_PAR_DEFAUT,
        routine: routine ? { nom: routine.nom } : null,
      }),
    });
    for (const m of historique.reverse()) {
      etat.messages.push({ role: m.role === "bot" ? "assistant" : "user", content: m.contenu });
    }
    if (routine) {
      etat.messages.push({ role: "user", content: `Routine « ${routine.nom} » : ${routine.consigne}` });
    }
  }

  let tours = tache.tours;

  const enregistrer = async (tours: number) => {
    await prisma.pinBotTache.updateMany({
      where: { id: tacheId, bailFence: fence },
      data: { etat: etat as unknown as Prisma.InputJsonValue, tours },
    });
  };

  /** Exécute un appel d'outil, ou suspend la tâche s'il demande un accord. */
  const executer = async (appel: AppelOutil, dejaAccorde: boolean): Promise<ResultatOutil | "suspendu"> => {
    const nom = appel.function.name;
    const args = lireArgs(appel);

    if (!dejaAccorde) {
      const verdict = decider(nom, args, await elementsDeLaPage(userId));
      if (verdict.decision === "interdit") return { texte: `Refusé : ${verdict.motif}` };
      if (verdict.decision === "accord") {
        const accord = await prisma.pinBotAccord.create({
          data: {
            tacheId,
            outil: nom,
            demande: { arguments: args } as Prisma.InputJsonValue,
            motif: verdict.motif,
          },
        });
        etat.appelEnAttente = { appel, accordId: accord.id };
        return "suspendu";
      }
    }

    await ajouterEvenement(pinbot.id, "outil", { appel: appel.id, nom, resume: resumeOutil(nom, args), statut: "en_cours" }, tacheId);
    let resultat: ResultatOutil;
    try {
      resultat =
        (await executerOutilDeBase(nom, args, ctx)) ??
        (await executerOutilOrdinateur(nom, args, ctx, mode)) ?? { texte: `Outil inconnu : ${nom}.` };
    } catch (erreur) {
      journal.erreur(`PinBot : l'outil ${nom} a échoué`, erreur);
      resultat = { texte: `Erreur de l'outil : ${erreur instanceof Error ? erreur.message : String(erreur)}` };
    }
    await ajouterEvenement(
      pinbot.id,
      "outil",
      { appel: appel.id, nom, resume: resumeOutil(nom, args), statut: "fini", resultat: resume(resultat.texte), image: Boolean(resultat.image) },
      tacheId
    );
    return resultat;
  };

  const repondreAOutil = (appel: AppelOutil, resultat: ResultatOutil) => {
    etat.messages.push({ role: "tool", tool_call_id: appel.id, content: resultat.texte });
    // Un message `tool` ne porte pas d'image chez la plupart des
    // fournisseurs : la capture suit, dans un message de l'utilisateur.
    if (resultat.image) {
      etat.messages.push({
        role: "user",
        content: [
          { type: "text", text: "Capture de l'écran après cette action :" },
          { type: "image_url", image_url: { url: resultat.image } },
        ],
      });
    }
  };

  const suspendre = async (statut: "attend_accord" | "attend_reponse" | "attend_reprise", donnees: Record<string, unknown>) => {
    await enregistrer(tours);
    await passer(tacheId, fence, statut);
    await ajouterEvenement(pinbot.id, "tache", { statut, ...donnees }, tacheId);
  };

  try {
    // Reprise après une décision de l'utilisateur sur une action engageante.
    if (etat.appelEnAttente) {
      const { appel, accordId } = etat.appelEnAttente;
      const accord = await prisma.pinBotAccord.findUnique({ where: { id: accordId } });
      etat.appelEnAttente = null;
      if (accord?.statut === "accepte") {
        const r = await executer(appel, true);
        if (r !== "suspendu") repondreAOutil(appel, r);
        await prisma.pinBotAccord.update({ where: { id: accordId }, data: { statut: "execute" } });
      } else {
        repondreAOutil(appel, { texte: "L'utilisateur a refusé cette action. Ne la retentez pas ; proposez une autre voie ou terminez." });
      }
    }

    while (tours < TOURS_MAX) {
      if (signal.aborted) return;
      const actuelle = await prisma.pinBotTache.findUnique({ where: { id: tacheId }, select: { statut: true, bailFence: true } });
      if (!actuelle || actuelle.bailFence !== fence || actuelle.statut !== "en_cours") return;

      // Ce que l'utilisateur a écrit pendant que le bot travaillait.
      const nouveaux = await prisma.pinBotMessage.findMany({
        where: { pinbotId: pinbot.id, role: "utilisateur", tacheId: null },
        orderBy: { createdAt: "asc" },
      });
      if (nouveaux.length > 0) {
        await prisma.pinBotMessage.updateMany({ where: { id: { in: nouveaux.map((m) => m.id) } }, data: { tacheId } });
        for (const m of nouveaux) etat.messages.push({ role: "user", content: m.contenu });
      }

      etat.messages = compacter(etat.messages);

      const quota = await quotaFor(userId);
      const entree = estimateTokens(JSON.stringify(etat.messages) + JSON.stringify(outils));
      const sortie = quota.limit > 0
        ? sortiePourBudget(entree, SORTIE_PAR_TOUR, persona.coefficient, quota.used, quota.limit)
        : SORTIE_PAR_TOUR;
      if (sortie === 0 || !peutPayer(quota.used, quota.limit, coutEstimeDeLAppel(entree, 64, persona.coefficient))) {
        await ajouterMessage(
          pinbot.id,
          "bot",
          `Votre budget de la semaine est atteint : je m'arrête ici. Il se renouvelle le ${new Intl.DateTimeFormat("fr-CH", { dateStyle: "long" }).format(quota.resetAt)}.`,
          tacheId
        );
        await passer(tacheId, fence, "terminee");
        await ajouterEvenement(pinbot.id, "tache", { statut: "terminee", raison: "budget" }, tacheId);
        return;
      }

      const reponse = await complete({
        llmProvider: persona.llmProvider,
        model: persona.model,
        provider: persona.provider,
        temperature: persona.temperature,
        effort: persona.effort,
        maxTokens: sortie,
        messages: etat.messages,
        tools: outils,
        toolChoice: "auto",
        parallelToolCalls: false,
        signal,
      });
      // `complete` ne rappelle pas `onUsage`, réservé au flux : la facturation
      // se fait ici, sur l'usage qu'il renvoie. Sans elle, PinBot travaillait
      // sans rien retirer au budget.
      await recordUsage(userId, "AGENT", persona.model, reponse.usage, persona.coefficient, "PINBOT");
      tours += 1;

      if (reponse.toolCalls.length === 0) {
        const texte = reponse.text.trim() || "C'est fait.";
        etat.messages.push({ role: "assistant", content: texte });
        await enregistrer(tours);
        await ajouterMessage(pinbot.id, "bot", texte, tacheId);
        await passer(tacheId, fence, "terminee");
        await ajouterEvenement(pinbot.id, "tache", { statut: "terminee" }, tacheId);
        return;
      }

      etat.messages.push({ role: "assistant", content: reponse.text || null, tool_calls: reponse.toolCalls });
      for (const appel of reponse.toolCalls) {
        const r = await executer(appel, false);
        if (r === "suspendu") {
          const accord = etat.appelEnAttente!;
          const enregistre = await prisma.pinBotAccord.findUnique({ where: { id: accord.accordId } });
          await suspendre("attend_accord", {
            accord: { id: accord.accordId, outil: appel.function.name, motif: enregistre?.motif ?? "" },
          });
          return;
        }
        repondreAOutil(appel, r);
        if (r.pause === "attend_reponse") {
          await ajouterMessage(pinbot.id, "bot", r.texte, tacheId);
          await suspendre("attend_reponse", { question: r.texte });
          return;
        }
        if (r.pause === "attend_reprise") {
          // La raison va dans le fil : c'est elle qui dit quoi faire à l'écran.
          await ajouterMessage(pinbot.id, "bot", r.texte, tacheId);
          await suspendre("attend_reprise", { raison: r.texte });
          return;
        }
      }
      await enregistrer(tours);
    }

    await ajouterMessage(
      pinbot.id,
      "bot",
      `J'ai atteint la limite de ${TOURS_MAX} étapes pour une même tâche. Dites-moi si je dois continuer.`,
      tacheId
    );
    await passer(tacheId, fence, "terminee");
    await ajouterEvenement(pinbot.id, "tache", { statut: "terminee", raison: "tours" }, tacheId);
  } catch (erreur) {
    if (signal.aborted) return;
    journal.erreur("PinBot : tâche en échec", erreur);
    await echouer(`Je n'ai pas pu terminer : ${messagePourUtilisateur(erreur)}`);
  }
}
