import "server-only";

import type { UsageKind } from "@/generated/prisma/enums";
import type { Usage } from "@/lib/openrouter";
import { debutDuCycle, finDuCycle } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

/**
 * Consommation de tokens et quotas.
 *
 * On compte tout ce qui est facturé par OpenRouter : la conversation, mais
 * aussi les appels internes d'extraction de mémoire et de titrage. Le nombre
 * de tokens n'est jamais montré à l'utilisateur — l'app n'affiche qu'un
 * pourcentage — mais il l'est à l'administrateur, qui règle les forfaits.
 */

export { debutDuCycle, finDuCycle };

/** Quota de repli pour un compte sans forfait. */
const FALLBACK_QUOTA = Number(process.env.MONTHLY_TOKEN_QUOTA ?? 2_000_000);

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
        estimated: usage.estimated,
      },
    });
  } catch (error) {
    console.error("Consommation non enregistrée :", error);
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
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      createdAt: true,
      plan: { select: { name: true, tokenQuota: true } },
      subscription: { select: { createdAt: true } },
    },
  });

  const ancre =
    account?.subscription?.createdAt ?? account?.createdAt ?? new Date();
  const periodStart = debutDuCycle(ancre);

  const used = await prisma.tokenUsage
    .aggregate({
      where: { userId, createdAt: { gte: periodStart } },
      _sum: { totalTokens: true },
    })
    .then((r) => r._sum.totalTokens ?? 0);

  const limit = account?.plan?.tokenQuota ?? FALLBACK_QUOTA;
  const unlimited = limit === 0;

  return {
    limit,
    used,
    percent: unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100)),
    exceeded: !unlimited && used >= limit,
    unlimited,
    planName: account?.plan?.name ?? null,
    periodStart,
    resetAt: finDuCycle(ancre),
  };
}
