import assert from "node:assert/strict";
import { test } from "node:test";
import { pinCodeAdminFilters } from "@/lib/pincode-telemetry-admin";

test("running excludes stale tasks and provider filtering composes with search", () => {
  const now = Date.UTC(2026, 8, 14);
  const filters = pinCodeAdminFilters(new URLSearchParams("status=RUNNING&error_kind=PROVIDER&q=alice&page=2"), now);
  assert.equal(filters.page, 2);
  assert.equal(filters.pageSize, 25);
  assert.deepEqual(filters.where.AND.at(-1), { providerErrorCount: { gt: 0 } });
  assert.deepEqual(filters.where.AND.at(-2), { status: "RUNNING", completedAt: null, lastHeartbeatAt: { gte: new Date(now - 15 * 60_000) } });
  assert.match(JSON.stringify(filters.where), /alice/);
});

test("stale includes running and warning states, without conflating explicit waiting or blocked", () => {
  const filters = pinCodeAdminFilters(new URLSearchParams("status=STALE&page=-100&days=invalid"));
  assert.equal(filters.page, 1);
  assert.ok(filters.days <= filters.retentionDays);
  assert.deepEqual(filters.where.AND.at(-1), { status: { in: ["RUNNING", "WARNING"] }, completedAt: null, lastHeartbeatAt: { lt: filters.staleBefore } });
});

test("completed warnings have a distinct filter and are excluded from active warnings", () => {
  const done = pinCodeAdminFilters(new URLSearchParams("status=COMPLETED_WITH_WARNINGS"));
  assert.deepEqual(done.where.AND.at(-1), { status: "WARNING", completedAt: { not: null } });
  const active = pinCodeAdminFilters(new URLSearchParams("status=WARNING"));
  assert.deepEqual(active.where.AND.at(-1), { status: "WARNING", completedAt: null, lastHeartbeatAt: { gte: active.staleBefore } });
});
