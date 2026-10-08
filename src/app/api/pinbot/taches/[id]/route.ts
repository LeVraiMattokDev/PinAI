import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { gardePinBot } from "@/lib/pinbot/garde";
import { ACTIFS } from "@/lib/pinbot/taches-rules";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

type Params = { params: Promise<{ id: string }> };

const corps = z.object({ action: z.literal("arreter") });

/** Arrête une tâche. Le worker coupe l'appel au modèle dans les secondes qui suivent. */
export async function POST(request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  if (!corps.safeParse(await request.json().catch(() => null)).success) {
    return Response.json({ error: (await textesServeur(T_API_PINBOT)).actionInconnue }, { status: 400 });
  }
  const { id } = await params;
  const r = await prisma.pinBotTache.updateMany({
    where: { id, pinbotId: g.pinbot.id, statut: { in: [...ACTIFS] } },
    data: { statut: "annulee", fin: new Date(), bailDe: null, bailJusqua: null },
  });
  if (r.count === 0) return Response.json({ error: (await textesServeur(T_API_PINBOT)).tacheFinie }, { status: 409 });
  await prisma.pinBotAccord.updateMany({ where: { tacheId: id, statut: "en_attente" }, data: { statut: "refuse", decideAt: new Date() } });
  await ajouterEvenement(g.pinbot.id, "tache", { statut: "annulee" }, id);
  return Response.json({ ok: true });
}
