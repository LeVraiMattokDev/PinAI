import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gardePinBot } from "@/lib/pinbot/garde";
import { prochaineExecution, UNE_FOIS } from "@/lib/pinbot/routines-rules";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

type Params = { params: Promise<{ id: string }> };

const corps = z.object({ active: z.boolean() });

/** Met en pause ou réactive une routine ; la réactiver recalcule sa date. */
export async function PATCH(request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).requeteInvalide }, { status: 400 });
  const { id } = await params;
  const routine = await prisma.pinBotRoutine.findFirst({ where: { id, pinbotId: g.pinbot.id } });
  if (!routine) return Response.json({ error: (await textesServeur(T_API_PINBOT)).routineIntrouvable }, { status: 404 });

  const prochaine = parsed.data.active
    ? routine.crons.includes(UNE_FOIS)
      ? routine.prochaineExecution && routine.prochaineExecution > new Date()
        ? routine.prochaineExecution
        : null
      : prochaineExecution(routine.crons, routine.fuseau, new Date())
    : null;
  if (parsed.data.active && !prochaine) {
    return Response.json({ error: (await textesServeur(T_API_PINBOT)).routinePassee }, { status: 409 });
  }
  const mise = await prisma.pinBotRoutine.update({
    where: { id },
    data: { active: parsed.data.active, prochaineExecution: prochaine },
  });
  return Response.json({ routine: mise });
}

export async function DELETE(_request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const { id } = await params;
  await prisma.pinBotRoutine.deleteMany({ where: { id, pinbotId: g.pinbot.id } });
  return Response.json({ ok: true });
}
