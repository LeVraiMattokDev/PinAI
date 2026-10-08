import { z } from "zod";
import { availablePersonas } from "@/lib/personas";
import { prisma } from "@/lib/prisma";
import { etatInitial } from "@/lib/pinbot/journal";
import { gardePinBot } from "@/lib/pinbot/garde";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

/** L'état du bot à l'ouverture de la page. */
export async function GET() {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  return Response.json({ pinbot: g.pinbot, ...(await etatInitial(g.pinbot.id)) });
}

const reglages = z.object({
  nom: z.string().trim().min(1).max(40).optional(),
  consignes: z.string().max(4000).optional(),
  personaId: z.string().nullable().optional(),
});

/** Nom, consignes permanentes et assistant du bot. */
export async function PATCH(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = reglages.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).reglagesInvalides }, { status: 400 });

  // Un assistant que le forfait n'autorise pas est refusé ici plutôt que
  // remplacé en silence au moment de travailler.
  if (parsed.data.personaId) {
    const autorises = await availablePersonas(g.droits.planId);
    if (!autorises.some((p) => p.id === parsed.data.personaId)) {
      return Response.json({ error: (await textesServeur(T_API_PINBOT)).assistantIndisponible }, { status: 400 });
    }
  }

  const pinbot = await prisma.pinBot.update({ where: { id: g.pinbot.id }, data: parsed.data });
  return Response.json({ pinbot });
}
