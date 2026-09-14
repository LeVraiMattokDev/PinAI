import type { Prisma } from "@/generated/prisma/client";
import { pinCodeRetentionDays, type PinCodeTelemetryStatus } from "@/lib/pincode-telemetry-rules";

const PERIODS = new Set([1, 7, 30, 90]);
export const PINCODE_ACTIVE_STATUSES: PinCodeTelemetryStatus[] = ["RUNNING", "WARNING"];

export function pinCodeAdminFilters(params: URLSearchParams, now = Date.now()) {
  const retentionDays = pinCodeRetentionDays();
  const requestedDays = Number(params.get("days") ?? 30);
  const days = Math.min(PERIODS.has(requestedDays) ? requestedDays : 30, retentionDays);
  const since = new Date(now - days * 86_400_000);
  const staleBefore = new Date(now - 15 * 60_000);
  const q = params.get("q")?.trim().slice(0, 120) ?? "";
  const status = params.get("status")?.toUpperCase() ?? "ALL";
  const requestedPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const filters: Prisma.PinCodeTaskWhereInput[] = [{ startedAt: { gte: since } }];
  if (q) filters.push({ OR: [
    { task: { contains: q, mode: "insensitive" } },
    { lastError: { contains: q, mode: "insensitive" } },
    { assistantName: { contains: q, mode: "insensitive" } },
    { model: { contains: q, mode: "insensitive" } },
    { clientVersion: { contains: q, mode: "insensitive" } },
    { platform: { contains: q, mode: "insensitive" } },
    { events: { some: { createdAt: { gte: since }, OR: [{ error: { contains: q, mode: "insensitive" } }, { detail: { contains: q, mode: "insensitive" } }] } } },
    { user: { name: { contains: q, mode: "insensitive" } } },
    { user: { email: { contains: q, mode: "insensitive" } } },
  ] });
  if (status === "STALE") filters.push({ status: { in: PINCODE_ACTIVE_STATUSES }, completedAt: null, lastHeartbeatAt: { lt: staleBefore } });
  else if (["RUNNING", "WARNING"].includes(status)) filters.push({ status: status as PinCodeTelemetryStatus, completedAt: null, lastHeartbeatAt: { gte: staleBefore } });
  else if (status === "COMPLETED_WITH_WARNINGS") filters.push({ status: "WARNING", completedAt: { not: null } });
  else if (["BLOCKED", "WAITING", "COMPLETED", "FAILED", "CANCELLED"].includes(status)) filters.push({ status: status as PinCodeTelemetryStatus });
  if (params.get("error_kind") === "PROVIDER") filters.push({ providerErrorCount: { gt: 0 } });
  if (params.get("error_kind") === "TOOL") filters.push({ toolErrorCount: { gt: 0 } });
  return { where: { AND: filters } satisfies Prisma.PinCodeTaskWhereInput, days, retentionDays, since, staleBefore, page, pageSize: 25 };
}
