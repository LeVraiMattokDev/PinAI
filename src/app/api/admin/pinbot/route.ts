import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { eteindre } from "@/lib/pinbot/ordinateur";
import { superviseurConfigure } from "@/lib/pinbot/superviseur";

/**
 * La supervision de PinBot : ce qui tourne en ce moment. Aucun contenu de
 * fil ni de page n'y figure — l'admin voit l'occupation, pas le travail.
 */
export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const [ordinateurs, taches, bots, routines] = await Promise.all([
    prisma.ordinateur.findMany({
      where: { etat: { in: ["allume", "demarrage"] } },
      orderBy: { derniereActivite: "desc" },
      select: {
        userId: true,
        etat: true,
        derniereActivite: true,
        controleJusqua: true,
        user: { select: { email: true } },
      },
    }),
    prisma.pinBotTache.groupBy({ by: ["statut"], _count: true, where: { statut: { notIn: ["terminee", "echouee", "annulee"] } } }),
    prisma.pinBot.count(),
    prisma.pinBotRoutine.count({ where: { active: true } }),
  ]);

  return Response.json({
    superviseur: superviseurConfigure(),
    maximum: Number(process.env.PINBOT_ORDINATEURS_MAX ?? 10),
    bots,
    routines,
    taches: Object.fromEntries(taches.map((t) => [t.statut, t._count])),
    ordinateurs: ordinateurs.map((o) => ({
      userId: o.userId,
      email: o.user.email,
      etat: o.etat,
      derniereActivite: o.derniereActivite,
      enMain: Boolean(o.controleJusqua && o.controleJusqua > new Date()),
    })),
  });
}

const corps = z.object({ userId: z.string().min(8).max(40), action: z.literal("eteindre") });

/** Éteint un ordinateur, par exemple pour libérer une place. Son dossier reste. */
export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Requête invalide." }, { status: 400 });
  await eteindre(parsed.data.userId);
  return Response.json({ ok: true });
}
