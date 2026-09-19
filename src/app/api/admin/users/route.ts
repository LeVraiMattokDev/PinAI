import { requireAdmin } from "@/lib/admin";
import { DEBUT_DE_PERIODE } from "@/lib/cycle-sql";
import { nombreEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { budgetDuCycle, pourcentageDuBudget } from "@/lib/budget-rules";
import { debutDuCycle, imageQuotaFor } from "@/lib/usage";
import { FUSEAU } from "@/lib/dates";
import { resolveUserEntitlements } from "@/lib/entitlement";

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
  const tri = url.searchParams.get("tri") === "usage" ? "usage" : "recent";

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

  // Trier par consommation ne se fait pas avec `orderBy` : la somme vit dans
  // une autre table, et il faut l'avoir calculée avant de découper les pages.
  // On demande donc l'ordre des identifiants en SQL, puis on charge ces
  // comptes-là.
  const ordreParUsage =
    tri === "usage"
      ? await prisma.$queryRaw<{ id: string }[]>`
          SELECT u.id
            FROM users u
            LEFT JOIN subscriptions s ON s."userId" = u.id
            LEFT JOIN token_usage t
              ON t."userId" = u.id AND t."createdAt" >= ${DEBUT_DE_PERIODE}
             AND t."paidWithCredits" = false
           WHERE (${q} = '' OR u.email ILIKE ${"%" + q + "%"} OR coalesce(u.name, '') ILIKE ${"%" + q + "%"})
             AND (${planId} = ''
                  OR (${planId} = 'none' AND u."planId" IS NULL)
                  OR u."planId" = ${planId})
           GROUP BY u.id
           ORDER BY coalesce(sum(t."coutMicros"), 0) DESC, u."createdAt" DESC
           LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`
      : null;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where: ordreParUsage
        ? { id: { in: ordreParUsage.map((r) => r.id) } }
        : where,
      orderBy: { createdAt: "desc" },
      ...(ordreParUsage ? {} : { skip: (page - 1) * PAGE_SIZE }),
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        blocked: true,
        createdAt: true,
        passwordHash: true,
        plan: { select: { id: true, name: true, budgetMensuelCents: true, imageQuota: true } },
        subscription: { select: { createdAt: true } },
        _count: { select: { conversations: true, memories: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  // Chaque compte a sa propre période : on somme par compte plutôt qu'en une
  // seule passe. Le calcul se fait ici, et non en SQL, pour que la console
  // affiche exactement le chiffre que l'intéressé voit dans son quota.
  const usedBy = new Map(
    await Promise.all(
      users.map(async (u) => {
        const debut = debutDuCycle(u.subscription?.createdAt ?? u.createdAt);
        const somme = await prisma.tokenUsage.aggregate({
          where: { userId: u.id, paidWithCredits: false, createdAt: { gte: debut } },
          _sum: { coutMicros: true },
        });
        return [u.id, somme._sum.coutMicros ?? 0] as const;
      }),
    ),
  );
  const creditsBy = new Map(
    (
      await prisma.creditAccount.findMany({
        where: { userId: { in: users.map((u) => u.id) } },
        select: { userId: true, soldeMicros: true },
      })
    ).map((c) => [c.userId, c.soldeMicros]),
  );
  const imagesBy = new Map(
    await Promise.all(
      users.map(async (u) => [u.id, await imageQuotaFor(u.id)] as const),
    ),
  );
  // `User.plan` ne représente que le contrat personnel. Le chat et l'API
  // passent par cette résolution centrale, qui tient aussi compte d'un siège
  // Team actif. La console doit montrer le même forfait et le même quota.
  const entitlementsBy = await resolveUserEntitlements(users.map((u) => u.id));

  // La requête d'ordre a fixé la suite : on la restitue, `findMany` ayant
  // rendu les comptes dans le sien.
  const ordonnes = ordreParUsage
    ? (ordreParUsage
        .map((r) => users.find((u) => u.id === r.id))
        .filter(Boolean) as typeof users)
    : users;
  // Un compte sans abonnement releve du forfait marque « gratuit ». Sans lui,
  // la console afficherait un pourcentage que l'interesse ne voit pas.
  const gratuit = await prisma.plan.findFirst({
    where: { isFree: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { name: true, budgetMensuelCents: true },
  });
  const fallbackBudget = nombreEnv("MONTHLY_BUDGET_CENTS", 65);

  return Response.json({
    total,
    page,
    pageSize: PAGE_SIZE,
    users: ordonnes.map(
      ({
        id,
        name,
        email,
        role,
        blocked,
        passwordHash,
        _count,
        plan,
        createdAt,
      }) => {
        const used = usedBy.get(id) ?? 0;
        const entitlement = entitlementsBy.get(id);
        const forfait = entitlement?.plan ?? gratuit;
        const limit = budgetDuCycle(forfait?.budgetMensuelCents ?? fallbackBudget);
        return {
          id,
          name,
          email,
          role,
          blocked,
          // On expose l'existence d'un mot de passe, jamais son empreinte.
          hasPassword: passwordHash !== null,
          planId: plan?.id ?? null,
          planName: forfait?.name ?? null,
          entitlementSource: entitlement?.source ?? "none",
          entitlementOrganizationId: entitlement?.organizationId ?? null,
          entitlementOrganizationName: entitlement?.organizationName ?? null,
          createdAt: dayFormat.format(createdAt),
          conversationCount: _count.conversations,
          memoryCount: _count.memories,
          coutUtiliseMicros: used,
          budgetCycleMicros: limit,
          creditsMicros: creditsBy.get(id) ?? 0,
          quotaPercent: pourcentageDuBudget(used, limit),
          imageQuota: imagesBy.get(id)?.limit ?? 0,
          imagesUsed: imagesBy.get(id)?.used ?? 0,
          imagesRemaining: imagesBy.get(id)?.remaining ?? 0,
        };
      },
    ),
  });
}
