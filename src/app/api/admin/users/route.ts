import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { startOfMonth } from "@/lib/usage";
import { FUSEAU } from "@/lib/dates";

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "short",
});

const PAGE_SIZE = 50;

/** Liste des comptes, filtrable par recherche libre et par forfait. */
export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const planId = url.searchParams.get("plan")?.trim() ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));

  const where = {
    ...(q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(planId ? (planId === "none" ? { planId: null } : { planId }) : {}),
  };

  const monthStart = startOfMonth();

  const [users, total, usage] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        blocked: true,
        createdAt: true,
        passwordHash: true,
        plan: { select: { id: true, name: true, tokenQuota: true } },
        _count: { select: { conversations: true, memories: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.tokenUsage.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: monthStart } },
      _sum: { totalTokens: true },
    }),
  ]);

  const usedBy = new Map(usage.map((r) => [r.userId, r._sum.totalTokens ?? 0]));
  const fallbackQuota = Number(process.env.MONTHLY_TOKEN_QUOTA ?? 2_000_000);

  return Response.json({
    total,
    page,
    pageSize: PAGE_SIZE,
    users: users.map(({ passwordHash, _count, plan, createdAt, ...u }) => {
      const used = usedBy.get(u.id) ?? 0;
      const limit = plan?.tokenQuota ?? fallbackQuota;
      return {
        ...u,
        // On expose l'existence d'un mot de passe, jamais son empreinte.
        hasPassword: passwordHash !== null,
        planId: plan?.id ?? null,
        planName: plan?.name ?? null,
        createdAt: dayFormat.format(createdAt),
        conversationCount: _count.conversations,
        memoryCount: _count.memories,
        tokensUsed: used,
        tokenQuota: limit,
        quotaPercent:
          limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100)),
      };
    }),
  });
}
