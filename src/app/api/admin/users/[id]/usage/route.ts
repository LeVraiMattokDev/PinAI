import { z } from "zod";

import { requireAdmin } from "@/lib/admin";
import { microsDepuisCentimes } from "@/lib/budget-rules";
import { prisma } from "@/lib/prisma";
import {
  ancreDuCycle,
  debutDuCycle,
  imageUsageWithAdjustments,
  quotaFor,
} from "@/lib/usage";

/**
 * Correction de l'usage du mois d'un compte.
 *
 * Rien n'est effacé : on ajoute une ligne d'ajustement, éventuellement
 * négative. L'historique de consommation reste donc entier — c'est lui qui
 * dit ce que le mois a réellement coûté — pendant que le quota, lui, tient
 * compte de la correction.
 *
 * Deux gestes possibles : remettre le compteur à zéro, ou rendre (ou
 * reprendre) un montant précis.
 *
 * Le montant se saisit en centimes. Un appel coûte un millième de centime, et
 * la base compte en micro-dollars, mais personne ne rend « 500 000 » à un
 * compte : on rend cinquante centimes.
 */

const tokenSchema = z.union([
  z.object({ scope: z.literal("tokens").optional(), action: z.literal("zero") }),
  z.object({
    /** Négatif pour rendre du quota, positif pour en consommer. */
    scope: z.literal("tokens").optional(),
    centimes: z.number().int().min(-1_000_000).max(1_000_000),
  }),
]);

const imageSchema = z.union([
  z.object({ scope: z.literal("images"), action: z.literal("zero") }),
  z.object({
    scope: z.literal("images"),
    /** Négatif pour rendre du quota, positif pour le déduire. */
    images: z.number().int().min(-1_000_000).max(1_000_000),
  }),
]);

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json().catch(() => null);
  const parsed = tokenSchema.safeParse(body);
  const parsedImages = imageSchema.safeParse(body);
  if (!parsed.success && !parsedImages.success) {
    return Response.json({ error: "Ajustement invalide." }, { status: 400 });
  }

  const { id } = await params;
  const compte = await prisma.user.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!compte) {
    return Response.json({ error: "Compte introuvable." }, { status: 404 });
  }

  if (parsedImages.success) {
    const debut = debutDuCycle(await ancreDuCycle(id));
    const [generated, corrections] = await Promise.all([
      prisma.tokenUsage.count({
        where: { userId: id, kind: "IMAGE", paidWithCredits: false, createdAt: { gte: debut } },
      }),
      prisma.imageQuotaAdjustment.aggregate({
        where: { userId: id, createdAt: { gte: debut } },
        _sum: { delta: true },
      }),
    ]);
    const used = imageUsageWithAdjustments(generated, corrections._sum.delta ?? 0);
    const delta = "action" in parsedImages.data ? -used : parsedImages.data.images;
    if (delta !== 0) {
      await prisma.imageQuotaAdjustment.create({ data: { userId: id, delta } });
    }
    return Response.json({ applique: delta });
  }

  // Le premier parse a validé le corps ; TypeScript ne le déduit pas après
  // l'embranchement des ajustements d'images.
  if (!parsed.success) {
    return Response.json({ error: "Ajustement invalide." }, { status: 400 });
  }

  let delta: number;
  if ("action" in parsed.data) {
    // Remettre à zéro, c'est retrancher exactement ce qui a été consommé
    // depuis le début de la période du compte, qui suit sa date anniversaire
    // et non le calendrier.
    const debut = debutDuCycle(await ancreDuCycle(id));
    const consomme = await prisma.tokenUsage
      .aggregate({
        where: { userId: id, paidWithCredits: false, createdAt: { gte: debut } },
        _sum: { coutMicros: true },
      })
      .then((r) => r._sum.coutMicros ?? 0);
    if (consomme === 0) {
      return Response.json({ quota: await quotaFor(id), applique: 0 });
    }
    delta = -consomme;
  } else {
    delta = microsDepuisCentimes(parsed.data.centimes);
  }

  if (delta !== 0) {
    await prisma.tokenUsage.create({
      data: {
        userId: id,
        kind: "AJUSTEMENT",
        model: "console",
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        billedTokens: 0,
        // Une correction porte sur le quota, qui est un budget : elle s'écrit
        // donc en argent, et n'invente aucun jeton. `coutMesure` reste faux —
        // ce montant vient de la console, pas d'un fournisseur.
        coutMicros: delta,
        coutMesure: false,
        estimated: false,
        paidWithCredits: false,
      },
    });
  }

  return Response.json({ quota: await quotaFor(id), applique: delta });
}
