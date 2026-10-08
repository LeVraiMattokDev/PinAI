import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { adresseNonConfirmee, gardePinBot } from "@/lib/pinbot/garde";
import { FUSEAU_PAR_DEFAUT, planifier } from "@/lib/pinbot/routines-rules";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

export async function GET() {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const routines = await prisma.pinBotRoutine.findMany({
    where: { pinbotId: g.pinbot.id },
    orderBy: [{ active: "desc" }, { prochaineExecution: "asc" }],
  });
  return Response.json({ routines });
}

const corps = z.object({
  nom: z.string().trim().min(1).max(80),
  consigne: z.string().trim().min(3).max(4000),
  cron: z.string().trim().min(9).max(100),
});

/** Une routine créée à la main, depuis l'onglet Routines. */
export async function POST(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const nonConfirmee = await adresseNonConfirmee(g.userId);
  if (nonConfirmee) return nonConfirmee;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).routineIncomplete }, { status: 400 });
  const plan = planifier({ cron: parsed.data.cron }, FUSEAU_PAR_DEFAUT, new Date());
  if ("erreur" in plan) return Response.json({ error: plan.erreur }, { status: 400 });
  const routine = await prisma.pinBotRoutine.create({
    data: {
      pinbotId: g.pinbot.id,
      nom: parsed.data.nom,
      consigne: parsed.data.consigne,
      crons: plan.crons,
      fuseau: FUSEAU_PAR_DEFAUT,
      prochaineExecution: plan.prochaine,
    },
  });
  return Response.json({ routine }, { status: 201 });
}
