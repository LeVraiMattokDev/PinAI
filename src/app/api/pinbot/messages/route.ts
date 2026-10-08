import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ajouterEvenement, ajouterMessage, tacheActive } from "@/lib/pinbot/journal";
import { adresseNonConfirmee, gardePinBot } from "@/lib/pinbot/garde";
import { quotaFor } from "@/lib/usage";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

const corps = z.object({ texte: z.string().trim().min(1).max(8000) });

/**
 * Un message de l'utilisateur.
 *
 * Bot au repos : le message ouvre une nouvelle tâche. Bot au travail : il se
 * glisse dans la tâche en cours, que le worker lit au tour suivant. Bot qui
 * attend une réponse : le message est cette réponse, et la tâche repart.
 */
export async function POST(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const nonConfirmee = await adresseNonConfirmee(g.userId);
  if (nonConfirmee) return nonConfirmee;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).messageInvalide }, { status: 400 });

  const quota = await quotaFor(g.userId);
  if (quota.exceeded) {
    return Response.json({ error: (await textesServeur(T_API_PINBOT)).budgetAtteint }, { status: 402 });
  }

  const active = await tacheActive(g.pinbot.id);
  if (!active) {
    const tache = await prisma.pinBotTache.create({ data: { pinbotId: g.pinbot.id } });
    const message = await ajouterMessage(g.pinbot.id, "utilisateur", parsed.data.texte, tache.id);
    await ajouterEvenement(g.pinbot.id, "tache", { statut: "en_file" }, tache.id);
    return Response.json({ message, tacheId: tache.id }, { status: 201 });
  }

  // Sans tâche rattachée : le worker l'adopte au prochain tour.
  const message = await ajouterMessage(g.pinbot.id, "utilisateur", parsed.data.texte, null);
  if (active.statut === "attend_reponse") {
    await prisma.pinBotTache.updateMany({
      where: { id: active.id, statut: "attend_reponse" },
      data: { statut: "en_file" },
    });
    await ajouterEvenement(g.pinbot.id, "tache", { statut: "en_file" }, active.id);
  }
  return Response.json({ message, tacheId: active.id }, { status: 201 });
}
