import assert from "node:assert/strict";
import { test } from "node:test";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { createPinCodeTelemetryService, type PersonaSnapshot } from "@/lib/pincode-telemetry-service";

type Row = Record<string, unknown>;
function database() {
  let tasks = new Map<string, Row>();
  let events = new Map<string, Row>();
  let conflict = false;
  let attempts = 0;
  const tx = {
    pinCodeTask: {
      async upsert({ create }: { create: Row }) {
        const key = `${create.userId}/${create.clientTaskId}`;
        if (!tasks.has(key)) tasks.set(key, { id: key, status: "RUNNING", requestCount: 0, toolErrorCount: 0, providerErrorCount: 0, startedAt: new Date(), completedAt: null, model: null, ...create });
        return { ...tasks.get(key) };
      },
      async update({ where, data }: { where: { id: string }; data: Row }) {
        const row = tasks.get(where.id)!;
        for (const [key, value] of Object.entries(data)) {
          row[key] = value && typeof value === "object" && "increment" in value ? Number(row[key] ?? 0) + Number(value.increment) : value;
        }
        return { ...row };
      },
    },
    pinCodeTaskEvent: {
      async createMany({ data }: { data: Row[] }) {
        const event = data[0];
        const key = `${event.taskId}/${event.eventId}`;
        if (events.has(key)) return { count: 0 };
        events.set(key, event);
        return { count: 1 };
      },
    },
  };
  const db = {
    async $transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
      attempts++;
      const originalTasks = structuredClone(tasks);
      const originalEvents = structuredClone(events);
      try {
        const result = await fn(tx as unknown as Prisma.TransactionClient);
        if (conflict) { conflict = false; throw Object.assign(new Error("concurrent write"), { code: "P2034" }); }
        return result;
      } catch (error) {
        tasks = originalTasks;
        events = originalEvents;
        throw error;
      }
    },
  } as Pick<PrismaClient, "$transaction">;
  return { service: createPinCodeTelemetryService(db), tasks: () => [...tasks.values()], events: () => [...events.values()], conflictNextCommit: () => { conflict = true; }, attempts: () => attempts };
}

const persona: PersonaSnapshot = { id: "assistant", name: "PinAI", model: "verified-model", llmProvider: "provider" };

test("duplicate delivery counts an error once, keeps all distinct errors and scopes ids to the user", async () => {
  const db = database();
  const event = { taskId: "task", eventId: "event-1", event: "tool.failed" as const, error: "API_KEY=private-value" };
  await db.service.recordTelemetry("user-a", event, persona);
  assert.deepEqual(await db.service.recordTelemetry("user-a", event, persona), { duplicate: true });
  await db.service.recordTelemetry("user-a", { ...event, eventId: "event-2", error: "Second tool failure" }, persona);
  await db.service.recordTelemetry("user-b", event, persona);
  assert.equal(db.tasks().length, 2);
  assert.equal(db.events().length, 3);
  assert.equal(db.tasks()[0].toolErrorCount, 2);
  assert.equal(db.tasks()[1].toolErrorCount, 1);
  assert.doesNotMatch(JSON.stringify(db.events()), /private-value/);
  assert.match(String(db.events()[1].error), /Second tool failure/);
});

test("server requests create missing tasks and client metadata cannot replace verified routing or counts", async () => {
  const db = database();
  await db.service.recordRequest("user", "task", persona, "request-1");
  await db.service.recordRequest("user", "task", persona, "request-1");
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.started", task: "A real task", clientVersion: "1.2.3", platform: "win32" }, { ...persona, model: "different-model", name: "Different assistant" });
  const row = db.tasks()[0];
  assert.equal(row.requestCount, 1);
  assert.equal(row.model, "verified-model");
  assert.equal(row.assistantName, "PinAI");
  assert.equal(row.task, "A real task");
  assert.equal(row.clientVersion, "1.2.3");
  assert.equal(db.events()[0].source, "SERVER");
  assert.equal(db.events()[0].model, "verified-model");
  assert.equal(db.events()[1].model, undefined);
});

test("provider failure can recover, but late starts, errors and finals cannot reopen cancellation", async () => {
  const db = database();
  await db.service.recordProviderError("user", "task", new Error("Provider timeout"));
  assert.equal(db.tasks()[0].status, "WARNING");
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.resumed" }, persona);
  assert.equal(db.tasks()[0].status, "RUNNING");
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.cancelled", durationMs: 1234 }, persona);
  const completedAt = db.tasks()[0].completedAt;
  const lastHeartbeatAt = db.tasks()[0].lastHeartbeatAt;
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.started" }, persona);
  await db.service.recordProviderError("user", "task", new Error("Late failure"));
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.completed", durationMs: 9999 }, persona);
  assert.equal(db.tasks()[0].status, "CANCELLED");
  assert.deepEqual(db.tasks()[0].completedAt, completedAt);
  assert.deepEqual(db.tasks()[0].lastHeartbeatAt, lastHeartbeatAt);
  assert.equal(db.tasks()[0].durationMs, 1234);
  assert.equal(db.tasks()[0].providerErrorCount, 2);
  assert.equal(db.events().length, 6);
});

test("serialization conflict rolls back the first attempt and retries without double counting", async () => {
  const db = database();
  db.conflictNextCommit();
  await db.service.recordRequest("user", "task", persona);
  assert.equal(db.attempts(), 2);
  assert.equal(db.events().length, 1);
  assert.equal(db.tasks()[0].requestCount, 1);
});

test("legacy telemetry without event ids and tasks without model requests remain supported", async () => {
  const db = database();
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.started" }, persona);
  await db.service.recordTelemetry("user", { taskId: "task", event: "task.completed" }, persona);
  assert.equal(db.events().length, 2);
  assert.equal(db.tasks()[0].status, "COMPLETED");
  assert.equal(db.tasks()[0].model, null);
  assert.equal(db.tasks()[0].requestCount, 0);
});

test("completion with reservations and final blockage remain closed after resume, heartbeat and provider events", async () => {
  for (const [event, expected] of [["task.completed", "WARNING"], ["task.blocked", "BLOCKED"]] as const) {
    const db = database();
    await db.service.recordTelemetry("user", { taskId: "task", event, status: "WARNING", durationMs: 456 }, persona);
    const row = db.tasks()[0];
    assert.equal(row.status, expected);
    assert.ok(row.completedAt instanceof Date);
    const completedAt = row.completedAt;
    const heartbeat = row.lastHeartbeatAt;
    await db.service.recordTelemetry("user", { taskId: "task", event: "task.resumed" }, persona);
    await db.service.recordTelemetry("user", { taskId: "task", event: "task.heartbeat" }, persona);
    await db.service.recordProviderError("user", "task", new Error("Late provider failure"));
    await db.service.recordTelemetry("user", { taskId: "task", event: "task.completed" }, persona);
    assert.equal(db.tasks()[0].status, expected);
    assert.deepEqual(db.tasks()[0].completedAt, completedAt);
    assert.deepEqual(db.tasks()[0].lastHeartbeatAt, heartbeat);
    assert.equal(db.tasks()[0].durationMs, 456);
    assert.equal(db.events().length, 5);
  }
});
