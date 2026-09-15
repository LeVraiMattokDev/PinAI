import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

/**
 * Actions groupées sur les comptes.
 *
 * Changer le forfait de quarante comptes un par un, c'est quarante requêtes,
 * quarante occasions de se tromper de ligne et aucune trace de ce qu'on
 * voulait faire. Ici l'intention est dite une fois, les garde-fous sont
 * vérifiés une fois, et l'écriture est atomique : soit tout le lot passe, soit
 * rien ne bouge.
 *
 * Les garde-fous sont exactement ceux de la route unitaire, à une différence
 * près : on refuse le lot entier plutôt que d'en écarter discrètement les
 * comptes problématiques. Un administrateur qui croit avoir suspendu
 * quarante comptes et n'en a suspendu que trente-neuf est moins bien servi
 * qu'un administrateur à qui on dit non.
 */

/** Au-delà, ce n'est plus une sélection : c'est un script qui aurait dû passer ailleurs. */
const MAX_LOT = 200;

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("plan"),
    ids: z.array(z.string().min(1)).min(1).max(MAX_LOT),
    /// Nul retire le forfait : le compte retombe sur le forfait gratuit.
    planId: z.string().min(1).nullable(),
  }),
  z.object({
    action: z.literal("role"),
    ids: z.array(z.string().min(1)).min(1).max(MAX_LOT),
    role: z.enum(["USER", "ADMIN"]),
  }),
  z.object({
    action: z.literal("blocked"),
    ids: z.array(z.string().min(1)).min(1).max(MAX_LOT),
    blocked: z.boolean(),
  }),
  z.object({
    action: z.literal("verifier"),
    ids: z.array(z.string().min(1)).min(1).max(MAX_LOT),
  }),
]);

const refus = (message: string) =>
  Response.json({ error: message }, { status: 400 });

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  // Une action groupée touche jusqu'à deux cents comptes d'un coup : la borne
  // n'est pas là contre un attaquant — il faudrait déjà être administrateur —
  // mais contre la boucle lancée par erreur.
  const verdict = rateLimit(`bulk:${guard.adminId}`, 30, 60_000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop d'actions groupées d'affilée. Patientez un instant.");
  }
  const parIp = rateLimit(`bulk-ip:${clientIp(request)}`, 60, 60_000);
  if (!parIp.ok) {
    return tooManyRequests(parIp, "Trop d'actions groupées depuis cette connexion.");
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return refus(parsed.error.issues[0]?.message ?? "Requête invalide.");
  }

  // Une sélection contient souvent deux fois la même ligne quand on a cliqué
  // vite ; le compte rendu final doit parler de comptes, pas de clics.
  const ids = [...new Set(parsed.data.ids)];

  const seDegrade =
    (parsed.data.action === "role" && parsed.data.role === "USER") ||
    (parsed.data.action === "blocked" && parsed.data.blocked);
  if (seDegrade && ids.includes(guard.adminId)) {
    return refus(
      "Votre propre compte fait partie de la sélection. Retirez-le avant de continuer."
    );
  }

  if (parsed.data.action === "role" && parsed.data.role === "USER") {
    // Il doit rester quelqu'un pour rouvrir la porte. On compte ce qui
    // subsisterait plutôt que de tester « est-ce le dernier ? » compte par
    // compte : rétrograder les deux derniers administrateurs d'un coup passe
    // ce test-là deux fois.
    const restants = await prisma.user.count({
      where: { role: "ADMIN", id: { notIn: ids } },
    });
    if (restants === 0) {
      return refus(
        "Cette sélection retirerait le dernier administrateur. Promouvez quelqu'un d'abord."
      );
    }
  }

  if (parsed.data.action === "plan" && parsed.data.planId) {
    const plan = await prisma.plan.findUnique({
      where: { id: parsed.data.planId },
      select: { id: true },
    });
    if (!plan) return refus("Forfait introuvable.");
  }

  const existants = await prisma.user.count({ where: { id: { in: ids } } });
  if (existants !== ids.length) {
    return refus(
      `${ids.length - existants} compte(s) de la sélection n'existent plus. Rafraîchissez la liste.`
    );
  }

  let touches = 0;
  if (parsed.data.action === "verifier") {
    // `emailVerified` vit sur les réglages, qui peuvent ne pas exister encore.
    // `upsert` n'accepte pas de lot : on écrit ligne à ligne, mais dans une
    // seule transaction pour garder le tout-ou-rien.
    await prisma.$transaction(
      ids.map((userId) =>
        prisma.userSettings.upsert({
          where: { userId },
          create: { userId, emailVerified: true },
          update: { emailVerified: true },
        })
      )
    );
    touches = ids.length;
  } else {
    const data =
      parsed.data.action === "plan"
        ? { planId: parsed.data.planId }
        : parsed.data.action === "role"
          ? { role: parsed.data.role }
          : { blocked: parsed.data.blocked };
    const res = await prisma.user.updateMany({ where: { id: { in: ids } }, data });
    touches = res.count;
  }

  // Une action groupée est un geste qu'on veut pouvoir retrouver après coup.
  // Les identifiants seulement : pas d'adresses dans le journal.
  journal.info(
    `Action groupée « ${parsed.data.action} » par ${guard.adminId} sur ${touches} compte(s)`
  );

  return Response.json({ ok: true, touches });
}
