import "server-only";

import type { PinCodeTaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  safePinCodeError,
  safePinCodeTask,
  type PinCodeTelemetryEvent,
} from "@/lib/pincode-telemetry-rules";

type PersonaSnapshot = {
  id: string | null;
  name: string;
  model: string;
  llmProvider: string;
};

type TelemetryInput = {
  event: PinCodeTelemetryEvent;
  taskId: string;
  sessionId?: string;
  task?: string;
  assistantId?: string | null;
  error?: string;
  stage?: string;
  durationMs?: number;
};

function statusFor(event: PinCodeTelemetryEvent): PinCodeTaskStatus {
  if (event === "task.completed") return "COMPLETED";
  if (event === "task.failed") return "FAILED";
  if (event === "task.cancelled") return "CANCELLED";
  return "RUNNING";
}

/** Enregistre les événements émis par le client sans jamais bloquer une génération. */
export async function recordPinCodeTelemetry(
  userId: string,
  input: TelemetryInput,
  persona: PersonaSnapshot,
) {
  const now = new Date();
  const terminal = input.event === "task.completed" || input.event === "task.failed" || input.event === "task.cancelled";
  const error = input.error ? safePinCodeError(input.error) : null;
  const task = safePinCodeTask(input.task ?? "Tâche PinCode");
  const stage = input.stage?.trim().slice(0, 80) || null;
  const toolFailure = input.event === "tool.failed";

  await prisma.pinCodeTask.upsert({
    where: { userId_clientTaskId: { userId, clientTaskId: input.taskId } },
    create: {
      userId,
      clientTaskId: input.taskId,
      sessionId: input.sessionId?.slice(0, 256) || null,
      task,
      status: statusFor(input.event),
      assistantId: input.assistantId ?? persona.id,
      assistantName: persona.name,
      model: persona.model,
      llmProvider: persona.llmProvider,
      toolErrorCount: toolFailure ? 1 : 0,
      lastError: error,
      errorStage: stage,
      durationMs: input.durationMs,
      completedAt: terminal ? now : null,
    },
    update: {
      ...(input.task ? { task } : {}),
      ...(input.sessionId ? { sessionId: input.sessionId.slice(0, 256) } : {}),
      status: statusFor(input.event),
      assistantId: input.assistantId ?? persona.id,
      assistantName: persona.name,
      model: persona.model,
      llmProvider: persona.llmProvider,
      ...(toolFailure ? { toolErrorCount: { increment: 1 } } : {}),
      ...(error ? { lastError: error } : {}),
      ...(stage ? { errorStage: stage } : {}),
      ...(input.durationMs !== undefined ? { durationMs: input.durationMs } : {}),
      ...(terminal ? { completedAt: now } : {}),
    },
  });
}

/** Associe chaque appel modèle à sa tâche, avec le modèle réellement résolu. */
export async function recordPinCodeRequest(
  userId: string,
  taskId: string | undefined,
  persona: PersonaSnapshot,
) {
  if (!taskId) return;
  await prisma.pinCodeTask.updateMany({
    where: { userId, clientTaskId: taskId },
    data: {
      assistantId: persona.id,
      assistantName: persona.name,
      model: persona.model,
      llmProvider: persona.llmProvider,
      requestCount: { increment: 1 },
    },
  });
}

/** Repli serveur si le client disparaît avant d'envoyer son événement final. */
export async function recordPinCodeProviderError(
  userId: string,
  taskId: string | undefined,
  error: unknown,
) {
  if (!taskId) return;
  const message = safePinCodeError(error instanceof Error ? error.message : "Erreur du fournisseur IA");
  await prisma.pinCodeTask.updateMany({
    where: { userId, clientTaskId: taskId },
    data: {
      status: "FAILED",
      lastError: message,
      errorStage: "provider",
      completedAt: new Date(),
    },
  });
}
