import "server-only";

import { prisma } from "@/lib/prisma";
import { createPinCodeTelemetryService } from "@/lib/pincode-telemetry-service";
import { pinCodeRetentionDays } from "@/lib/pincode-telemetry-rules";

const service = createPinCodeTelemetryService(prisma);
export const recordPinCodeTelemetry = service.recordTelemetry;
export const recordPinCodeRequest = service.recordRequest;
export const recordPinCodeProviderError = service.recordProviderError;

let nextMaintenanceAt = 0;

/** Traffic-driven maintenance: one bounded batch per minute per process.
 * Only PinCode telemetry is touched. Expired data is hidden immediately by reads.
 */
export async function maintainPinCodeTelemetry() {
  const now = Date.now();
  if (now < nextMaintenanceAt) return;
  nextMaintenanceAt = now + 60_000;
  const before = new Date(now - pinCodeRetentionDays() * 86_400_000);
  try {
    await prisma.$transaction(async (tx) => {
      const expired = await tx.pinCodeTaskEvent.findMany({ where: { createdAt: { lt: before } }, orderBy: { createdAt: "asc" }, take: 500, select: { id: true } });
      if (expired.length) await tx.pinCodeTaskEvent.deleteMany({ where: { id: { in: expired.map(({ id }) => id) }, createdAt: { lt: before } } });
      // Delete summaries only after every event has expired and been purged.
      // This prevents an unbounded cascading delete for very large histories.
      const tasks = await tx.pinCodeTask.findMany({ where: { lastHeartbeatAt: { lt: before }, events: { none: {} } }, take: 100, select: { id: true } });
      if (tasks.length) await tx.pinCodeTask.deleteMany({ where: { id: { in: tasks.map(({ id }) => id) }, lastHeartbeatAt: { lt: before }, events: { none: {} } } });
    }, { timeout: 5_000, isolationLevel: "Serializable" });
  } catch {
    console.warn("PinCode telemetry maintenance failed; another request will retry.");
  }
}
