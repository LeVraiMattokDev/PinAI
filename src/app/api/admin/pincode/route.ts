import type { PinCodeTaskStatus, Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const PERIODS = new Set([1, 7, 30, 90]);

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  const requestedDays = Number(url.searchParams.get("days") ?? 30);
  const days = PERIODS.has(requestedDays) ? requestedDays : 30;
  const status = url.searchParams.get("status")?.toUpperCase() ?? "ALL";
  const since = new Date(Date.now() - days * 86_400_000);
  const staleBefore = new Date(Date.now() - 15 * 60_000);

  const search: Prisma.PinCodeTaskWhereInput | undefined = q
    ? {
        OR: [
          { task: { contains: q, mode: "insensitive" } },
          { lastError: { contains: q, mode: "insensitive" } },
          { assistantName: { contains: q, mode: "insensitive" } },
          { model: { contains: q, mode: "insensitive" } },
          { user: { name: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
        ],
      }
    : undefined;

  let statusWhere: Prisma.PinCodeTaskWhereInput | undefined;
  if (status === "STALE") statusWhere = { status: "RUNNING", updatedAt: { lt: staleBefore } };
  else if (["RUNNING", "COMPLETED", "FAILED", "CANCELLED"].includes(status)) {
    statusWhere = { status: status as PinCodeTaskStatus };
  }

  const baseWhere: Prisma.PinCodeTaskWhereInput = { startedAt: { gte: since } };
  const listWhere: Prisma.PinCodeTaskWhereInput = {
    AND: [baseWhere, ...(search ? [search] : []), ...(statusWhere ? [statusWhere] : [])],
  };

  const [tasks, total, byUser, byStatus, duration, totals, stale, byModel] = await Promise.all([
    prisma.pinCodeTask.findMany({
      where: listWhere,
      orderBy: { startedAt: "desc" },
      take: 100,
      select: {
        id: true,
        clientTaskId: true,
        task: true,
        status: true,
        assistantName: true,
        model: true,
        llmProvider: true,
        requestCount: true,
        toolErrorCount: true,
        lastError: true,
        errorStage: true,
        durationMs: true,
        startedAt: true,
        completedAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.pinCodeTask.count({ where: baseWhere }),
    prisma.pinCodeTask.groupBy({ by: ["userId"], where: baseWhere }),
    prisma.pinCodeTask.groupBy({ by: ["status"], where: baseWhere, _count: { _all: true } }),
    prisma.pinCodeTask.aggregate({ where: { ...baseWhere, durationMs: { not: null } }, _avg: { durationMs: true } }),
    prisma.pinCodeTask.aggregate({ where: baseWhere, _sum: { requestCount: true, toolErrorCount: true } }),
    prisma.pinCodeTask.count({ where: { ...baseWhere, status: "RUNNING", updatedAt: { lt: staleBefore } } }),
    prisma.pinCodeTask.groupBy({ by: ["assistantName", "model"], where: baseWhere, _count: { _all: true } }),
  ]);

  const statuses = new Map(byStatus.map((row) => [row.status, row._count._all]));
  return Response.json({
    days,
    summary: {
      tasks: total,
      users: byUser.length,
      running: Math.max(0, (statuses.get("RUNNING") ?? 0) - stale),
      stale,
      completed: statuses.get("COMPLETED") ?? 0,
      failed: statuses.get("FAILED") ?? 0,
      cancelled: statuses.get("CANCELLED") ?? 0,
      averageDurationMs: Math.round(duration._avg.durationMs ?? 0),
      requests: totals._sum.requestCount ?? 0,
      toolErrors: totals._sum.toolErrorCount ?? 0,
    },
    models: byModel
      .sort((a, b) => b._count._all - a._count._all)
      .slice(0, 8)
      .map((row) => ({
        assistantName: row.assistantName,
        model: row.model,
        tasks: row._count._all,
      })),
    tasks: tasks.map((task) => ({
      ...task,
      displayStatus: task.status === "RUNNING" && task.updatedAt < staleBefore ? "STALE" : task.status,
      startedAt: task.startedAt.toISOString(),
      completedAt: task.completedAt?.toISOString() ?? null,
      updatedAt: task.updatedAt.toISOString(),
    })),
  });
}
