import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { maintainPinCodeTelemetry } from "@/lib/pincode-telemetry";
import { PINCODE_ACTIVE_STATUSES, pinCodeAdminFilters } from "@/lib/pincode-telemetry-admin";

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const params = new URL(request.url).searchParams;
  const { where, days, retentionDays, staleBefore, page, pageSize } = pinCodeAdminFilters(params);
  await maintainPinCodeTelemetry();
  const taskId = params.get("task_id");
  if (taskId) {
    const before = new Date(Date.now() - retentionDays * 86_400_000);
    const task = await prisma.pinCodeTask.findFirst({ where: { id: taskId, startedAt: { gte: before } }, select: { id: true } });
    if (!task) return Response.json({ error: "Tâche introuvable ou expirée." }, { status: 404 });
    const rawPage = Number(params.get("events_page") ?? 1);
    const eventsPage = Number.isInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100_000) : 1;
    const eventWhere = { taskId, createdAt: { gte: before } };
    const [events, total] = await Promise.all([
      prisma.pinCodeTaskEvent.findMany({ where: eventWhere, orderBy: [{ createdAt: "asc" }, { id: "asc" }], skip: (eventsPage - 1) * 50, take: 50,
        select: { id: true, event: true, source: true, status: true, detail: true, error: true, stage: true, clientVersion: true, platform: true, assistantName: true, model: true, llmProvider: true, createdAt: true } }),
      prisma.pinCodeTaskEvent.count({ where: eventWhere }),
    ]);
    return Response.json({ events, page: eventsPage, total, hasMore: eventsPage * 50 < total }, { headers: { "Cache-Control": "no-store" } });
  }

  // Reuse the exact same filter for rows, counters, users, durations and routing.
  const [total, byUser, byStatus, duration, totals, stale, byModel, completedWithWarnings] = await Promise.all([
    prisma.pinCodeTask.count({ where }),
    prisma.pinCodeTask.groupBy({ by: ["userId"], where }),
    prisma.pinCodeTask.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.pinCodeTask.aggregate({ where, _avg: { durationMs: true } }),
    prisma.pinCodeTask.aggregate({ where, _sum: { requestCount: true, toolErrorCount: true, providerErrorCount: true } }),
    prisma.pinCodeTask.groupBy({ by: ["status"], where: { AND: [where, { status: { in: PINCODE_ACTIVE_STATUSES }, completedAt: null, lastHeartbeatAt: { lt: staleBefore } }] }, _count: { _all: true } }),
    prisma.pinCodeTask.groupBy({ by: ["assistantName", "model", "llmProvider"], where: { AND: [where, { requestCount: { gt: 0 } }] }, _count: { _all: true } }),
    prisma.pinCodeTask.count({ where: { AND: [where, { status: "WARNING", completedAt: { not: null } }] } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pages);
  const tasks = await prisma.pinCodeTask.findMany({
    where, orderBy: [{ startedAt: "desc" }, { id: "desc" }], take: pageSize, skip: (currentPage - 1) * pageSize,
    select: {
      id: true, clientTaskId: true, task: true, status: true, assistantName: true, model: true, llmProvider: true,
      requestCount: true, toolErrorCount: true, providerErrorCount: true, lastError: true, errorStage: true,
      durationMs: true, startedAt: true, completedAt: true, updatedAt: true, lastHeartbeatAt: true,
      clientVersion: true, platform: true, _count: { select: { events: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  });
  const statuses = new Map(byStatus.map((row) => [row.status, row._count._all]));
  const staleStatuses = new Map(stale.map((row) => [row.status, row._count._all]));
  return Response.json({
    days, retentionDays, page: currentPage, pages, pageSize, total,
    summary: {
      tasks: total, users: byUser.length,
      running: Math.max(0, (statuses.get("RUNNING") ?? 0) - (staleStatuses.get("RUNNING") ?? 0)),
      warning: Math.max(0, (statuses.get("WARNING") ?? 0) - (staleStatuses.get("WARNING") ?? 0) - completedWithWarnings),
      completedWithWarnings,
      stale: stale.reduce((sum, row) => sum + row._count._all, 0),
      waiting: statuses.get("WAITING") ?? 0, blocked: statuses.get("BLOCKED") ?? 0,
      completed: statuses.get("COMPLETED") ?? 0, failed: statuses.get("FAILED") ?? 0, cancelled: statuses.get("CANCELLED") ?? 0,
      averageDurationMs: duration._avg.durationMs === null ? null : Math.round(duration._avg.durationMs),
      requests: totals._sum.requestCount ?? 0, toolErrors: totals._sum.toolErrorCount ?? 0, providerErrors: totals._sum.providerErrorCount ?? 0,
    },
    models: byModel.sort((a, b) => b._count._all - a._count._all).slice(0, 8).map((row) => ({
      assistantName: row.assistantName, model: row.model, llmProvider: row.llmProvider, tasks: row._count._all,
    })),
    tasks: tasks.map((task) => ({
      ...task,
      displayStatus: task.status === "WARNING" && task.completedAt !== null ? "COMPLETED_WITH_WARNINGS"
        : task.completedAt === null && PINCODE_ACTIVE_STATUSES.includes(task.status) && task.lastHeartbeatAt < staleBefore ? "STALE" : task.status,
      eventCount: task._count.events,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}
