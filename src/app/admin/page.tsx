import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminView } from "@/components/views/AdminView";

export const metadata: Metadata = { title: "Admin" };

const DAYS = 30;

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "short",
});

/** Une barre par jour sur les trente derniers jours, zéros compris. */
async function messagesPerDay() {
  const rows = await prisma.$queryRaw<
    { day: Date; deep: bigint; fast: bigint }[]
  >`
    SELECT date_trunc('day', "createdAt") AS day,
           count(*) FILTER (WHERE "deepThink") AS deep,
           count(*) FILTER (WHERE NOT "deepThink") AS fast
      FROM messages
     WHERE role = 'USER'
       AND "createdAt" >= now() - make_interval(days => ${DAYS})
     GROUP BY 1
     ORDER BY 1
  `;

  const byDay = new Map(
    rows.map((r) => [
      r.day.toISOString().slice(0, 10),
      { deep: Number(r.deep), fast: Number(r.fast) },
    ])
  );

  const out: { label: string; deep: number; fast: number }[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const hit = byDay.get(key) ?? { deep: 0, fast: 0 };
    out.push({ label: dayFormat.format(d), ...hit });
  }
  return out;
}

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/admin");
  if (session.user.role !== "ADMIN") redirect("/chat");

  const since30 = new Date();
  since30.setDate(since30.getDate() - 30);

  const [
    userCount,
    newUsers,
    conversationCount,
    memoryCount,
    messages30,
    deep30,
    plans,
    users,
    chart,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.conversation.count(),
    prisma.userMemory.count(),
    prisma.message.count({
      where: { role: "USER", createdAt: { gte: since30 } },
    }),
    prisma.message.count({
      where: { role: "USER", deepThink: true, createdAt: { gte: since30 } },
    }),
    prisma.plan.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { users: true } } },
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
        plan: { select: { id: true, name: true } },
        _count: { select: { conversations: true, memories: true } },
      },
    }),
    messagesPerDay(),
  ]);

  const withoutPlan = await prisma.user.count({ where: { planId: null } });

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
        messages30,
        deep30,
      }}
      chart={chart}
      plans={plans.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        priceMonthlyCents: p.priceMonthlyCents,
        priceYearlyCents: p.priceYearlyCents,
        currency: p.currency,
        perLabel: p.perLabel,
        perLabelYearly: p.perLabelYearly,
        messageQuota: p.messageQuota,
        features: p.features,
        badge: p.badge,
        highlighted: p.highlighted,
        isPublic: p.isPublic,
        position: p.position,
        userCount: p._count.users,
      }))}
      withoutPlan={withoutPlan}
      users={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        blocked: u.blocked,
        planId: u.plan?.id ?? null,
        planName: u.plan?.name ?? null,
        createdAt: dayFormat.format(u.createdAt),
        conversationCount: u._count.conversations,
        memoryCount: u._count.memories,
      }))}
      currentAdminId={session.user.id}
    />
  );
}
