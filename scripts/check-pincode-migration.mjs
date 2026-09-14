// Optional offline migration check using the in-memory PostgreSQL bundled with Prisma.
// No DATABASE_URL, network server or persistent database is used.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
try {
  await db.exec('CREATE TABLE "users" ("id" TEXT PRIMARY KEY); INSERT INTO "users" VALUES (\'migration-test-user\');');
  await db.exec(await readFile(new URL("../prisma/migrations/20260912120000_pincode_telemetry/migration.sql", import.meta.url), "utf8"));
  await db.exec(`INSERT INTO "pincode_tasks" ("id", "userId", "clientTaskId", "task", "status", "requestCount", "lastError", "updatedAt")
    VALUES ('migration-test-task', 'migration-test-user', 'client-task', 'Existing task', 'CANCELLED', 3, 'Existing error', '2026-09-10 10:00:00');`);
  await db.exec(await readFile(new URL("../prisma/migrations/20260914120000_pincode_event_history/migration.sql", import.meta.url), "utf8"));
  const { rows: [task] } = await db.query('SELECT *, "lastHeartbeatAt" = "updatedAt" AS "heartbeatPreserved" FROM "pincode_tasks"');
  assert.equal(task.task, "Existing task");
  assert.equal(task.status, "CANCELLED");
  assert.equal(task.requestCount, 3);
  assert.equal(task.lastError, "Existing error");
  assert.equal(task.providerErrorCount, 0);
  assert.equal(task.heartbeatPreserved, true);
  await db.exec(`INSERT INTO "pincode_task_events" ("id", "taskId", "eventId", "event", "source", "status")
    VALUES ('event-one', 'migration-test-task', 'same-event', 'tool.failed', 'CLIENT', 'WARNING');`);
  await assert.rejects(db.exec(`INSERT INTO "pincode_task_events" ("id", "taskId", "eventId", "event", "source")
    VALUES ('event-two', 'migration-test-task', 'same-event', 'tool.failed', 'CLIENT');`), { code: "23505" });
  await assert.rejects(db.exec(`INSERT INTO "pincode_task_events" ("id", "taskId", "eventId", "event", "source")
    VALUES ('event-three', 'missing-task', 'another-event', 'tool.failed', 'CLIENT');`), { code: "23503" });
  await db.exec('DELETE FROM "users" WHERE "id" = \'migration-test-user\'');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM "pincode_tasks"')).rows[0].count, 0);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM "pincode_task_events"')).rows[0].count, 0);
  console.log("PinCode migration passed: existing summaries and heartbeat timestamps preserved; new states, unique event IDs, foreign keys and account deletion cascade verified in ephemeral PostgreSQL.");
} finally {
  await db.close();
}
