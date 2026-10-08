import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { gardePinBot } from "@/lib/pinbot/garde";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

type Params = { params: Promise<{ id: string }> };

const corps = z.object({ decision: z.enum(["accepter", "refuser"]) });

/**
 * La décision de l'utilisateur sur une action engageante. Accepter n'exécute
 * rien ici : la tâche repart dans le worker, qui exécute exactement la
 * demande enregistrée, et rien d'autre.
 */
export async function POST(request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).decisionInvalide }, { status: 400 });
  const { id } = await params;

  const accord = await prisma.pinBotAccord.findFirst({
    where: { id, statut: "en_attente", tache: { pinbotId: g.pinbot.id } },
  });
  if (!accord) return Response.json({ error: (await textesServeur(T_API_PINBOT)).accordClos }, { status: 409 });

  const statut = parsed.data.decision === "accepter" ? "accepte" : "refuse";
  await prisma.$transaction([
    prisma.pinBotAccord.update({ where: { id }, data: { statut, decideAt: new Date() } }),
    prisma.pinBotTache.updateMany({
      where: { id: accord.tacheId, statut: "attend_accord" },
      data: { statut: "en_file" },
    }),
  ]);
  await ajouterEvenement(g.pinbot.id, "accord", { id, statut, outil: accord.outil, motif: accord.motif }, accord.tacheId);
  return Response.json({ ok: true });
}
