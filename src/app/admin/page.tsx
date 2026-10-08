import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { doubleAuthManquante } from "@/lib/admin";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { budgetDuCycle } from "@/lib/budget-rules";
import { debutDuCycle, imageQuotaFor } from "@/lib/usage";
import { resolveUserEntitlements } from "@/lib/entitlement";
import { getAllDocs } from "@/lib/cms/content";
import { etatDesAnnonces } from "@/lib/admin/annonces";
import { siteStats } from "@/lib/admin/stats";
import { modelSettings } from "@/lib/cms/model";
import { offreEtudiante } from "@/lib/etudiant";
import { demandesEnAttente, listerDemandes } from "@/lib/etudiant-demande";
import { estEffort } from "@/lib/effort";
import { normalizeLlmProvider } from "@/lib/llm";
import { droitOuvert } from "@/lib/remise";
import { formatDate, readBody } from "@/lib/blog";
import { AdminView } from "@/components/views/AdminView";
import { FUSEAU } from "@/lib/dates";

export const metadata: Metadata = { title: "Admin" };

const DAYS = 30;

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "short",
});
// L'échéance d'un droit se lit avec son année : « 3 sept. » ne dit pas si
// c'est cette année ou dans deux ans, et c'est justement la question.
const dayLongFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const stampFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Tokens consommés par jour sur trente jours, la conversation d'un côté et les
 * tâches internes (mémoire, titrage) de l'autre. Les jours sans trafic sont
 * remplis à zéro pour que le graphique garde une largeur constante.
 */
async function tokensPerDay() {
  const rows = await prisma.$queryRaw<
    { day: Date; chat: bigint; internal: bigint }[]
  >`
    SELECT date_trunc('day', "createdAt") AS day,
           coalesce(sum("totalTokens") FILTER (WHERE kind = 'CHAT'), 0) AS chat,
           coalesce(sum("totalTokens") FILTER (WHERE kind IN ('MEMORY', 'TITLE')), 0) AS internal
      FROM token_usage
     WHERE "createdAt" >= now() - make_interval(days => ${DAYS})
       AND kind <> 'AJUSTEMENT'
     GROUP BY 1
     ORDER BY 1
  `;

  const byDay = new Map(
    rows.map((r) => [
      r.day.toISOString().slice(0, 10),
      { chat: Number(r.chat), internal: Number(r.internal) },
    ])
  );

  const out: { label: string; chat: number; internal: number }[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const hit = byDay.get(d.toISOString().slice(0, 10)) ?? {
      chat: 0,
      internal: 0,
    };
    out.push({ label: dayFormat.format(d), ...hit });
  }
  return out;
}

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/admin");
  if (session.user.role !== "ADMIN") redirect("/chat");
  // Sans double authentification, la console renvoie vers les paramètres :
  // les routes /api/admin la refuseraient de toute façon.
  if (await doubleAuthManquante(session.user.id)) redirect("/parametres?onglet=securite&raison=admin");

  const since30 = new Date();
  since30.setDate(since30.getDate() - 30);

  const [
    allUserIds,
    newUsers,
    conversationCount,
    memoryCount,
    tokens30,
    tokensChat30,
    estimated30,
    plans,
    users,
    chart,
    services,
    incidents,
    docs,
    posts,
    documentationPosts,
    personas,
    stats,
    annonces,
    reglages,
    demandes,
    attente,
    offreEtudiante_,
  ] = await Promise.all([
    prisma.user.findMany({ select: { id: true } }),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.conversation.count(),
    prisma.userMemory.count(),
    prisma.tokenUsage
      .aggregate({
        where: { createdAt: { gte: since30 }, kind: { not: "AJUSTEMENT" } },
        _sum: { totalTokens: true },
      })
      .then((r) => r._sum.totalTokens ?? 0),
    prisma.tokenUsage
      .aggregate({
        where: { kind: "CHAT", createdAt: { gte: since30 } },
        _sum: { totalTokens: true },
      })
      .then((r) => r._sum.totalTokens ?? 0),
    prisma.tokenUsage.count({
      where: {
        estimated: true,
        createdAt: { gte: since30 },
        kind: { not: "AJUSTEMENT" },
      },
    }),
    prisma.plan.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        blocked: true,
        createdAt: true,
        plan: { select: { id: true, name: true, budgetMensuelCents: true, imageQuota: true } },
        subscription: { select: { createdAt: true } },
        _count: { select: { conversations: true, memories: true } },
      },
    }),
    tokensPerDay(),
    prisma.service.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.incident.findMany({
      orderBy: { startedAt: "desc" },
      include: { updates: { orderBy: { postedAt: "desc" } } },
    }),
    getAllDocs(),
    prisma.blogPost.findMany({
      where: { kind: "blog" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.blogPost.findMany({
      where: { kind: "documentation" },
      orderBy: [{ tag: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.persona.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    siteStats(),
    etatDesAnnonces(),
    modelSettings(),
    listerDemandes(),
    demandesEnAttente(),
    offreEtudiante(),
  ]);

  const [entitlementsByUser, usageEntries, imageEntries] = await Promise.all([
    resolveUserEntitlements(allUserIds.map((user) => user.id)),
    Promise.all(
      users.map(async (u) => {
        const periodStart = debutDuCycle(u.subscription?.createdAt ?? u.createdAt);
        const usage = await prisma.tokenUsage.aggregate({
          where: { userId: u.id, createdAt: { gte: periodStart } },
          _sum: { coutMicros: true },
        });
        return [u.id, usage._sum.coutMicros ?? 0] as const;
      }),
    ),
    Promise.all(users.map(async (u) => [u.id, await imageQuotaFor(u.id)] as const)),
  ]);
  const usedByUser = new Map(usageEntries);
  // Une seule requête pour tous les soldes : la boucle par compte au-dessus
  // existe parce que chaque période est différente, ce qui n'est pas le cas ici.
  const creditsParCompte = new Map(
    (
      await prisma.creditAccount.findMany({
        where: { userId: { in: users.map((u) => u.id) } },
        select: { userId: true, soldeMicros: true },
      })
    ).map((c) => [c.userId, c.soldeMicros]),
  );
  const imageUsageByUser = new Map(imageEntries);
  const fallbackBudget = Number(process.env.MONTHLY_BUDGET_CENTS ?? 65);
  const freePlan = plans.find((plan) => plan.isFree) ?? null;
  const effectiveUsersByPlan = new Map<string, number>();
  let withoutEffectivePlan = 0;
  for (const user of allUserIds) {
    const planId = entitlementsByUser.get(user.id)?.planId;
    if (!planId) {
      withoutEffectivePlan += 1;
      continue;
    }
    effectiveUsersByPlan.set(planId, (effectiveUsersByPlan.get(planId) ?? 0) + 1);
  }
  const userCount = allUserIds.length;

  return (
    <AdminView
      admin={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
      }}
      kpis={{
        userCount,
        newUsers,
        conversationCount,
        memoryCount,
        tokens30,
        tokensChat30,
        estimated30,
      }}
      chart={chart}
      stats={stats}
      promptsGeneraux={{
        identite: reglages.identity,
        memoire: reglages.memoryInstructions,
      }}
      plans={plans.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        taglineEn: p.taglineEn,
        featuresEn: p.featuresEn,
        badgeEn: p.badgeEn,
        priceMonthlyCents: p.priceMonthlyCents,
        priceYearlyCents: p.priceYearlyCents,
        currency: p.currency,
        perLabel: p.perLabel,
        perLabelYearly: p.perLabelYearly,
        budgetMensuelCents: p.budgetMensuelCents,
        imageQuota: p.imageQuota,
        pinbotInclus: p.pinbotInclus,
        pinbotHeuresMois: p.pinbotHeuresMois,
        stripePriceMonthly: p.stripePriceMonthly,
        stripePriceYearly: p.stripePriceYearly,
        features: p.features,
        badge: p.badge,
        highlighted: p.highlighted,
        isPublic: p.isPublic,
        isFree: p.isFree,
        etudiantEligible: p.etudiantEligible,
        position: p.position,
        defaultPersonaId: p.defaultPersonaId,
        organizationId: p.organizationId,
        userCount: effectiveUsersByPlan.get(p.id) ?? 0,
      }))}
      withoutPlan={withoutEffectivePlan}
      demandesEnAttente={attente}
      remiseEtudiante={offreEtudiante_.remise}
      demandes={demandes.map((d) => ({
        id: d.id,
        statut: d.status,
        etablissement: d.etablissement,
        justification: d.justification,
        motif: d.motif,
        carte: d.carteRecue,
        depose: dayFormat.format(d.createdAt),
        decide: d.decidedAt ? dayFormat.format(d.decidedAt) : null,
        fin: d.expiresAt ? dayLongFormat.format(d.expiresAt) : null,
        expire: d.status === "ACCEPTEE" && !droitOuvert(d.expiresAt),
        compte: { nom: d.user.name, email: d.user.email },
      }))}
      users={users.map((u) => {
        const used = usedByUser.get(u.id) ?? 0;
        const entitlement = entitlementsByUser.get(u.id);
        const effectivePlan = entitlement?.plan ?? freePlan;
        const limit = budgetDuCycle(effectivePlan?.budgetMensuelCents ?? fallbackBudget);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          blocked: u.blocked,
          planId: u.plan?.id ?? null,
          planName: effectivePlan?.name ?? null,
          entitlementSource: entitlement?.source ?? "none",
          entitlementOrganizationId: entitlement?.organizationId ?? null,
          entitlementOrganizationName: entitlement?.organizationName ?? null,
          createdAt: dayFormat.format(u.createdAt),
          conversationCount: u._count.conversations,
          memoryCount: u._count.memories,
          coutUtiliseMicros: used,
          budgetCycleMicros: limit,
          creditsMicros: creditsParCompte.get(u.id) ?? 0,
          quotaPercent:
            limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100)),
          imageQuota: imageUsageByUser.get(u.id)?.limit ?? 0,
          imagesUsed: imageUsageByUser.get(u.id)?.used ?? 0,
          imagesRemaining: imageUsageByUser.get(u.id)?.remaining ?? 0,
        };
      })}
      services={services.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        state: s.state,
        uptime: s.uptime,
        position: s.position,
      }))}
      incidents={incidents.map((i) => ({
        id: i.id,
        title: i.title,
        severity: i.severity,
        status: i.status,
        isPublic: i.isPublic,
        startedAt: stampFormat.format(i.startedAt),
        resolvedAt: i.resolvedAt ? stampFormat.format(i.resolvedAt) : null,
        updates: i.updates.map((u) => ({
          id: u.id,
          body: u.body,
          postedAt: stampFormat.format(u.postedAt),
        })),
      }))}
      content={Object.fromEntries(
        [...docs.stored.entries()].map(([k, v]) => [
          k,
          (v ?? undefined) as Record<string, unknown> | undefined,
        ])
      )}
      annonces={annonces}
      posts={posts.map((p) => ({
        id: p.id,
        slug: p.slug,
        tag: p.tag,
        title: p.title,
        excerpt: p.excerpt,
        author: p.author,
        lead: p.lead,
        coverImage: p.coverImage,
        coverSize:
          p.coverSize === "compact" || p.coverSize === "wide" || p.coverSize === "normal"
            ? p.coverSize
            : null,
        body: readBody(p.body),
        toc: p.toc,
        readingTime: p.readingTime,
        featured: p.featured,
        isPublic: p.isPublic,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        publishedLabel: formatDate(p.publishedAt),
      }))}
      documentationPosts={documentationPosts.map((p) => ({
        id: p.id,
        slug: p.slug,
        tag: p.tag,
        title: p.title,
        excerpt: p.excerpt,
        author: p.author,
        lead: p.lead,
        coverImage: p.coverImage,
        coverSize:
          p.coverSize === "compact" || p.coverSize === "wide" || p.coverSize === "normal"
            ? p.coverSize
            : null,
        body: readBody(p.body),
        toc: p.toc,
        readingTime: p.readingTime,
        featured: false,
        isPublic: p.isPublic,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        publishedLabel: formatDate(p.publishedAt),
      }))}
      personas={personas.map((p) => ({
        ...p,
        llmProvider: normalizeLlmProvider(p.llmProvider),
        // La colonne est un texte libre en base ; la console n'en connaît que
        // quatre valeurs. Un mot inconnu vaut « rien d'imposé » plutôt que de
        // s'afficher comme un choix qui n'existe pas.
        effort: estEffort(p.effort) ? p.effort : null,
      }))}
      currentAdminId={session.user.id}
    />
  );
}
