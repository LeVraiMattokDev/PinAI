import "server-only";

import { unstable_cache } from "next/cache";

import type { UsageKind, UsageSource } from "@/generated/prisma/enums";
import { TAGS } from "@/lib/cache";
import type { Usage } from "@/lib/llm";
import {
  imageQuotaState,
  imageUsageWithAdjustments,
  type ImageQuota,
} from "@/lib/image-quota";
import { debutDuCycle, finDuCycle } from "@/lib/dates";
import { nombreEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { journal } from "@/lib/journal";
import { resolveUserEntitlement } from "@/lib/entitlement";

/**
 * Consommation de tokens et quotas.
 *
 * On compte tout ce que traite le fournisseur : la conversation, mais
 * aussi les appels internes d'extraction de mémoire et de titrage. Le nombre
 * de tokens n'est jamais montré à l'utilisateur — l'app n'affiche qu'un
 * pourcentage — mais il l'est à l'administrateur, qui règle les forfaits.
 */

export { debutDuCycle, finDuCycle };
export {
  imageQuotaState,
  imageUsageWithAdjustments,
  type ImageQuota,
} from "@/lib/image-quota";

/**
 * Dernier recours pour un compte sans forfait, quand aucun forfait n'est
 * marqué « gratuit » dans la console. Une variable d'environnement ne se règle
 * pas depuis l'interface : mieux vaut déclarer un forfait gratuit.
 */
const FALLBACK_QUOTA = nombreEnv(
  "WEEKLY_TOKEN_QUOTA",
  nombreEnv("MONTHLY_TOKEN_QUOTA", 500_000),
);

/**
 * Forfait appliqué aux comptes qui n'en ont aucun.
 *
 * Il est lu à chaque calcul de quota, et non recopié sur les comptes : changer
 * son volume dans la console vaut aussitôt pour tout le monde, sans avoir à
 * repasser sur les inscrits.
 */
const forfaitGratuit = unstable_cache(
  async () =>
    prisma.plan.findFirst({
      where: { isFree: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { name: true, tokenQuota: true, imageQuota: true },
    }),
  ["forfait-gratuit"],
  { tags: [TAGS.plans] },
);

/**
 * Début du mois calendaire. Sert aux statistiques générales de la console,
 * qui regardent l'activité du service entier : la période d'un compte, elle,
 * ne suit pas le calendrier (voir plus bas).
 */
export function startOfMonth(from = new Date()) {
  const d = new Date(from);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Enregistre un appel. Ne doit jamais faire échouer la requête appelante. */
export async function recordUsage(
  userId: string,
  kind: UsageKind,
  model: string,
  usage: Usage,
  /**
   * Ce qu'un jeton de cet assistant pèse dans le quota. Un modèle quatre fois
   * plus cher se règle à 4 : l'utilisateur voit son pourcentage descendre
   * quatre fois plus vite, sans jamais savoir pourquoi.
   */
  coefficient = 1,
  source: UsageSource = "PINAI",
) {
  try {
    await prisma.tokenUsage.create({
      data: {
        userId,
        kind,
        model,
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        totalTokens: usage.totalTokens,
        // Le brut et le facturé côte à côte : sans le premier, on ne saurait
        // plus dire si une semaine chère vient du volume ou de la pondération.
        billedTokens: Math.round(usage.totalTokens * Math.max(0, coefficient)),
        estimated: usage.estimated,
        source,
      },
    });
  } catch (error) {
    journal.erreur("Consommation non enregistrée", error);
  }
}

export type Quota = {
  /** Tokens inclus par mois. 0 = illimité. */
  limit: number;
  used: number;
  /** Pourcentage consommé, plafonné à 100. Nul si illimité. */
  percent: number;
  exceeded: boolean;
  unlimited: boolean;
  planName: string | null;
  /** Début de la période en cours, date anniversaire du compte. */
  periodStart: Date;
  /** Prochaine remise à zéro. */
  resetAt: Date;
};

/** Images disponibles pour le cycle courant. 0 signifie que le forfait n'en inclut aucune. */
export async function imageQuotaFor(userId: string): Promise<ImageQuota> {
  const [account, entitlement] = await Promise.all([prisma.user.findUnique({
    where: { id: userId },
    select: {
      createdAt: true,
      plan: { select: { imageQuota: true } },
      subscription: { select: { createdAt: true } },
    },
  }), resolveUserEntitlement(userId)]);
  const anchor = account?.subscription?.createdAt ?? account?.createdAt ?? new Date();
  const periodStart = debutDuCycle(anchor);
  const [generated, adjustments] = await Promise.all([
    prisma.tokenUsage.count({
      where: { userId, kind: "IMAGE", createdAt: { gte: periodStart } },
    }),
    prisma.imageQuotaAdjustment.aggregate({
      where: { userId, createdAt: { gte: periodStart } },
      _sum: { delta: true },
    }),
  ]);
  // Un administrateur peut rendre une ou plusieurs générations. Le compteur
  // ne descend jamais sous zéro : un crédit en trop reste un crédit futur,
  // il ne transforme pas l'interface en « -3 images consommées ».
  const used = imageUsageWithAdjustments(generated, adjustments._sum.delta ?? 0);
  const free = entitlement.plan ? null : await forfaitGratuit();
  const limit = entitlement.plan?.imageQuota ?? free?.imageQuota ?? 0;
  return imageQuotaState(limit, used);
}

/**
 * Ce sur quoi la période d'un compte est calée : le jour de souscription si
 * l'abonnement existe, sinon le jour de création du compte.
 */
export async function ancreDuCycle(userId: string): Promise<Date> {
  const compte = await prisma.user.findUnique({
    where: { id: userId },
    select: { createdAt: true, subscription: { select: { createdAt: true } } },
  });
  return compte?.subscription?.createdAt ?? compte?.createdAt ?? new Date();
}

export async function quotaFor(userId: string): Promise<Quota> {
  const [account, entitlement] = await Promise.all([prisma.user.findUnique({
    where: { id: userId },
    select: {
      createdAt: true,
      plan: { select: { name: true, tokenQuota: true } },
      subscription: { select: { createdAt: true } },
    },
  }), resolveUserEntitlement(userId)]);

  const ancre =
    account?.subscription?.createdAt ?? account?.createdAt ?? new Date();
  const periodStart = debutDuCycle(ancre);

  const used = await prisma.tokenUsage
    .aggregate({
      where: { userId, createdAt: { gte: periodStart } },
      _sum: { billedTokens: true },
    })
    .then((r) => r._sum.billedTokens ?? 0);

  const gratuit = entitlement.plan ? null : await forfaitGratuit();
  const forfait = entitlement.plan ?? gratuit;

  const limit = forfait?.tokenQuota ?? FALLBACK_QUOTA;
  const unlimited = limit === 0;

  return {
    limit,
    used,
    percent: unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100)),
    exceeded: !unlimited && used >= limit,
    unlimited,
    planName: forfait?.name ?? null,
    periodStart,
    resetAt: finDuCycle(ancre),
  };
}
