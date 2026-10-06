import "server-only";

import { complete, type OutilDeclare } from "@/lib/llm";
import type { ResolvedPersona } from "@/lib/personas";
import { prisma } from "@/lib/prisma";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { FUSEAU_PAR_DEFAUT, planifier } from "@/lib/pinbot/routines-rules";
import { recordUsage } from "@/lib/usage";

/**
 * Les outils de PinBot qui ne touchent pas à l'ordinateur.
 *
 * Les noms sont en français parce que le modèle les lit dans un prompt écrit
 * en français, et que l'utilisateur les retrouve dans son journal d'activité.
 */

export type ResultatOutil = {
  /** Ce que le modèle reçoit en retour de l'appel. */
  texte: string;
  /** Une capture, pour un modèle qui voit. */
  image?: string;
  /** L'outil met la tâche en pause jusqu'à un geste de l'utilisateur. */
  pause?: "attend_reponse" | "attend_reprise";
};

export type ContexteOutil = {
  userId: string;
  pinbotId: string;
  tacheId: string;
  persona: ResolvedPersona;
};

const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []): OutilDeclare => ({
  type: "function",
  function: {
    name,
    description,
    parameters: { type: "object", properties, required, additionalProperties: false },
  },
});

export function outilsDeBase(options: { web: boolean }): OutilDeclare[] {
  const outils: OutilDeclare[] = [
    fn("informer", "Annonce à l'utilisateur une étape en cours, en une phrase. N'arrête pas la tâche.", {
      message: { type: "string", description: "Une phrase, au vouvoiement." },
    }, ["message"]),
    fn("demander", "Pose une question à l'utilisateur et met la tâche en pause jusqu'à sa réponse. À réserver aux décisions qui changent la suite.", {
      question: { type: "string" },
    }, ["question"]),
    fn("retenir", "Retient une information durable sur l'utilisateur ou son travail, pour les prochaines tâches.", {
      note: { type: "string", description: "Une phrase courte et factuelle." },
    }, ["note"]),
    fn("oublier", "Supprime une note retenue, par son identifiant entre crochets.", {
      id: { type: "string" },
    }, ["id"]),
    fn("planifier", "Crée une routine : une consigne que tu exécuteras seul, à une date ou de façon récurrente. Donne exactement un des champs cron, dans_minutes ou le.", {
      nom: { type: "string", description: "Nom court, montré à l'utilisateur." },
      consigne: { type: "string", description: "Ce que tu devras faire, écrit pour toi-même." },
      cron: { type: "string", description: "Récurrence, cron à 5 champs, heure de Suisse. Ex. « 0 8 * * 1 » chaque lundi à 8 h." },
      dans_minutes: { type: "number", description: "Une seule fois, dans tant de minutes." },
      le: { type: "string", description: "Une seule fois, à cette date ISO 8601." },
    }, ["nom", "consigne"]),
    fn("routines", "Liste les routines existantes.", {}),
    fn("annuler_routine", "Désactive une routine, par son identifiant.", { id: { type: "string" } }, ["id"]),
  ];
  if (options.web) {
    outils.push(
      fn("chercher_web", "Cherche sur le web et renvoie une synthèse avec ses sources.", {
        requete: { type: "string" },
      }, ["requete"])
    );
  }
  return outils;
}

const texte = (args: Record<string, unknown>, cle: string) =>
  typeof args[cle] === "string" ? (args[cle] as string).trim() : "";

export async function executerOutilDeBase(
  nom: string,
  args: Record<string, unknown>,
  ctx: ContexteOutil
): Promise<ResultatOutil | null> {
  switch (nom) {
    case "informer": {
      await ajouterEvenement(ctx.pinbotId, "progression", { texte: texte(args, "message").slice(0, 500) }, ctx.tacheId);
      return { texte: "Message transmis." };
    }

    case "demander": {
      const question = texte(args, "question").slice(0, 2000);
      if (!question) return { texte: "Erreur : question vide." };
      return { texte: question, pause: "attend_reponse" };
    }

    case "retenir": {
      const note = texte(args, "note").slice(0, 500);
      if (!note) return { texte: "Erreur : note vide." };
      const nombre = await prisma.pinBotNote.count({ where: { pinbotId: ctx.pinbotId } });
      if (nombre >= 200) return { texte: "Mémoire pleine (200 notes) : oubliez d'abord une note obsolète." };
      const creee = await prisma.pinBotNote.create({ data: { pinbotId: ctx.pinbotId, contenu: note } });
      await ajouterEvenement(ctx.pinbotId, "note", { id: creee.id, contenu: note, action: "ajout" }, ctx.tacheId);
      return { texte: `Retenu sous l'identifiant ${creee.id}.` };
    }

    case "oublier": {
      const id = texte(args, "id");
      const r = await prisma.pinBotNote.deleteMany({ where: { id, pinbotId: ctx.pinbotId } });
      if (r.count === 0) return { texte: "Aucune note avec cet identifiant." };
      await ajouterEvenement(ctx.pinbotId, "note", { id, action: "retrait" }, ctx.tacheId);
      return { texte: "Note oubliée." };
    }

    case "planifier": {
      const nomRoutine = texte(args, "nom").slice(0, 80);
      const consigne = texte(args, "consigne").slice(0, 4000);
      if (!nomRoutine || !consigne) return { texte: "Erreur : nom et consigne sont requis." };
      const nombre = await prisma.pinBotRoutine.count({ where: { pinbotId: ctx.pinbotId, active: true } });
      if (nombre >= 20) return { texte: "Limite de 20 routines actives atteinte : annulez-en une d'abord." };
      const demande = texte(args, "cron")
        ? { cron: texte(args, "cron") }
        : typeof args.dans_minutes === "number"
          ? { dansMinutes: args.dans_minutes }
          : texte(args, "le")
            ? { le: texte(args, "le") }
            : null;
      if (!demande) return { texte: "Erreur : donnez cron, dans_minutes ou le." };
      const plan = planifier(demande, FUSEAU_PAR_DEFAUT, new Date());
      if ("erreur" in plan) return { texte: `Erreur : ${plan.erreur}` };
      const routine = await prisma.pinBotRoutine.create({
        data: {
          pinbotId: ctx.pinbotId,
          nom: nomRoutine,
          consigne,
          crons: plan.crons,
          fuseau: FUSEAU_PAR_DEFAUT,
          prochaineExecution: plan.prochaine,
        },
      });
      await ajouterEvenement(ctx.pinbotId, "routine", { id: routine.id, nom: nomRoutine, action: "creation", prochaine: plan.prochaine.toISOString() }, ctx.tacheId);
      return { texte: `Routine créée (${routine.id}). Première exécution : ${plan.prochaine.toISOString()}.` };
    }

    case "routines": {
      const liste = await prisma.pinBotRoutine.findMany({
        where: { pinbotId: ctx.pinbotId, active: true },
        orderBy: { prochaineExecution: "asc" },
      });
      if (liste.length === 0) return { texte: "Aucune routine active." };
      return {
        texte: liste
          .map((r) => `- [${r.id}] ${r.nom} — ${r.crons.join(", ")} — prochaine : ${r.prochaineExecution?.toISOString() ?? "aucune"}`)
          .join("\n"),
      };
    }

    case "annuler_routine": {
      const id = texte(args, "id");
      const r = await prisma.pinBotRoutine.updateMany({
        where: { id, pinbotId: ctx.pinbotId },
        data: { active: false, prochaineExecution: null },
      });
      if (r.count === 0) return { texte: "Aucune routine avec cet identifiant." };
      await ajouterEvenement(ctx.pinbotId, "routine", { id, action: "annulation" }, ctx.tacheId);
      return { texte: "Routine désactivée." };
    }

    case "chercher_web": {
      const requete = texte(args, "requete").slice(0, 500);
      if (!requete) return { texte: "Erreur : requête vide." };
      const { persona } = ctx;
      const r = await complete({
        llmProvider: persona.llmProvider,
        model: persona.model,
        provider: persona.provider,
        webSearch: true,
        maxTokens: 1200,
        messages: [
          {
            role: "system",
            content:
              "Tu fais une recherche pour un agent. Réponds en français par une synthèse factuelle et datée, suivie de la liste des sources consultées sous forme de liens.",
          },
          { role: "user", content: requete },
        ],
      });
      // `complete` ne rappelle pas `onUsage` : on facture sur l'usage renvoyé.
      await recordUsage(ctx.userId, "AGENT", persona.model, r.usage, persona.coefficient, "PINBOT");
      return { texte: r.text.trim() || "La recherche n'a rien renvoyé." };
    }

    default:
      return null;
  }
}
