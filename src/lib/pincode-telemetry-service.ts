import "server-only";

import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { isPinCodeFinalEvent, isPinCodeTerminal, nextPinCodeStatus, safePinCodeError, safePinCodeTask, safePinCodeTelemetryText, type PinCodeTelemetryEvent, type PinCodeTelemetryStatus } from "@/lib/pincode-telemetry-rules";

export type PersonaSnapshot = { id: string | null; name: string; model: string; llmProvider: string };
export type TelemetryInput = {
  event: PinCodeTelemetryEvent;
  eventId?: string;
  taskId: string;
  sessionId?: string;
  task?: string;
  assistantId?: string | null;
  error?: string;
  detail?: string;
  stage?: string;
  status?: PinCodeTelemetryStatus;
  clientVersion?: string;
  platform?: string;
  durationMs?: number;
};

type StoredInput = Omit<TelemetryInput, "event"> & { event: TelemetryInput["event"] | "model.requested" | "provider.failed"; source: "CLIENT" | "SERVER" };
type Database = Pick<PrismaClient, "$transaction">;

/** Event + summary commit together. Serializable retries protect concurrent finals and duplicate deliveries. */
export function createPinCodeTelemetryService(db: Database) {
  async function record(userId: string, input: StoredInput, persona?: PersonaSnapshot) {
    const now = new Date();
    const eventId = `${input.source}:${input.eventId ?? randomUUID()}`;
    const error = input.error ? safePinCodeError(input.error) : null;
    const detail = input.detail ? safePinCodeError(input.detail) : null;
    const stage = input.stage ? safePinCodeTelemetryText(input.stage, 80) : null;
    const clientVersion = input.clientVersion ? safePinCodeTelemetryText(input.clientVersion, 80) : null;
    const platform = input.platform ? safePinCodeTelemetryText(input.platform, 80) : null;
    const verifiedRequest = input.source === "SERVER" && input.event === "model.requested" && persona;

    for (let attempt = 0; ; attempt++) {
      try {
        return await db.$transaction(async (tx) => {
          const task = await tx.pinCodeTask.upsert({
            where: { userId_clientTaskId: { userId, clientTaskId: input.taskId } },
            create: {
              userId, clientTaskId: input.taskId,
              task: safePinCodeTask(input.task ?? "Tâche PinCode"),
              sessionId: input.sessionId ? safePinCodeTelemetryText(input.sessionId, 256) : null,
              assistantId: persona?.id, assistantName: persona?.name,
              clientVersion, platform, lastHeartbeatAt: now,
            },
            update: {},
          });
          // completedAt also seals a warning completion or a final blocked task.
          const wasTerminal = task.completedAt !== null || isPinCodeTerminal(task.status);
          const status = wasTerminal ? task.status : nextPinCodeStatus(task.status, input.event, input.status);
          const inserted = await tx.pinCodeTaskEvent.createMany({
            data: [{
              taskId: task.id, eventId, event: input.event, source: input.source,
              status, error, detail, stage, clientVersion, platform,
              ...(verifiedRequest ? { assistantName: persona.name, model: persona.model, llmProvider: persona.llmProvider } : {}),
              createdAt: now,
            }],
            skipDuplicates: true,
          });
          if (!inserted.count) return { duplicate: true };
          const update: Prisma.PinCodeTaskUpdateInput = {
            status,
            ...(!wasTerminal ? {
              lastHeartbeatAt: now,
              ...(input.task ? { task: safePinCodeTask(input.task) } : {}),
              ...(clientVersion ? { clientVersion } : {}),
              ...(platform ? { platform } : {}),
              ...(input.sessionId ? { sessionId: safePinCodeTelemetryText(input.sessionId, 256) } : {}),
              ...(isPinCodeFinalEvent(input.event) ? { completedAt: now, durationMs: input.durationMs ?? Math.max(0, Math.min(2_147_483_647, now.getTime() - task.startedAt.getTime())) } : {}),
            } : {}),
            ...(input.event === "tool.failed" ? { toolErrorCount: { increment: 1 } } : {}),
            ...(input.event === "provider.failed" ? { providerErrorCount: { increment: 1 } } : {}),
            ...(error ? { lastError: error, errorStage: stage } : {}),
            ...(verifiedRequest ? {
              assistantId: persona.id, assistantName: persona.name,
              model: persona.model, llmProvider: persona.llmProvider,
              requestCount: { increment: 1 },
            } : {}),
          };
          await tx.pinCodeTask.update({ where: { id: task.id }, data: update });
          return { duplicate: false };
        }, { isolationLevel: "Serializable", timeout: 10_000 });
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? error.code : null;
        if (attempt < 3 && (code === "P2034" || code === "P2002")) continue;
        throw error;
      }
    }
  }

  return {
    recordTelemetry: (userId: string, input: TelemetryInput, persona: PersonaSnapshot) => record(userId, { ...input, source: "CLIENT" }, persona),
    recordRequest: (userId: string, taskId: string | undefined, persona: PersonaSnapshot, eventId?: string) => taskId
      ? record(userId, { taskId, eventId, event: "model.requested", source: "SERVER" }, persona)
      : Promise.resolve(),
    recordProviderError: (userId: string, taskId: string | undefined, error: unknown, eventId?: string) => taskId
      ? record(userId, { taskId, eventId, event: "provider.failed", source: "SERVER", stage: "provider", error: error instanceof Error ? error.message : "Erreur du fournisseur IA" })
      : Promise.resolve(),
  };
}
