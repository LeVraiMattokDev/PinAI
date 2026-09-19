import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import ts from "typescript";
import { z } from "zod";
import * as budget from "./budget-rules";
import * as dates from "./dates";
import * as images from "./image-quota";
import type * as UsageModule from "./usage";

// Les modules réels tournent avec une base en mémoire. Aucun import ne peut
// ouvrir la base configurée ni appeler un fournisseur pendant ces tests.
function load<T>(path: string, dependencies: Record<string, unknown>): T {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const loaded = { exports: {} };
  const execute = new Script(`(function(require, module, exports) { ${outputText}\n})`)
    .runInNewContext({ Date, Math, Number, Response, Request });
  execute((id: string) => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`);
    return dependencies[id];
  }, loaded, loaded.exports);
  return loaded.exports as T;
}

type UsageRow = {
  userId: string;
  createdAt: Date;
  source: string;
  kind: string;
  coutMicros: number;
  paidWithCredits: boolean;
  prixMicros?: number;
};
type UsageFilter = {
  userId: string;
  createdAt: { gte: Date };
  kind?: string;
  paidWithCredits?: boolean;
};

function fixture() {
  const now = new Date();
  const anchor = new Date(now);
  anchor.setDate(anchor.getDate() - 3);
  const old = new Date(anchor);
  old.setDate(old.getDate() - 7);
  const rows: UsageRow[] = [
    { userId: "user", createdAt: now, source: "PINAI", kind: "CHAT", coutMicros: 30_000, paidWithCredits: false },
    { userId: "user", createdAt: now, source: "PINCODE", kind: "CHAT", coutMicros: 10_000, paidWithCredits: false },
    { userId: "user", createdAt: now, source: "PINAI", kind: "AJUSTEMENT", coutMicros: -20_000, paidWithCredits: false },
    { userId: "user", createdAt: now, source: "API", kind: "CHAT", coutMicros: 1_000_000, paidWithCredits: true },
    // Une clé API utilisée dans PinCode garde sa bourse, même si un très petit
    // prix facturé s'arrondit à zéro : le montant ne décide pas du quota.
    { userId: "user", createdAt: now, source: "PINCODE", kind: "CHAT", coutMicros: 1_000_000, paidWithCredits: true, prixMicros: 0 },
    { userId: "user", createdAt: old, source: "PINAI", kind: "CHAT", coutMicros: 1_000_000, paidWithCredits: false },
    { userId: "other", createdAt: now, source: "PINAI", kind: "CHAT", coutMicros: 1_000_000, paidWithCredits: false },
  ];
  const selected = (where: UsageFilter) => rows.filter((row) =>
    row.userId === where.userId && row.createdAt >= where.createdAt.gte &&
    (where.kind === undefined || row.kind === where.kind) &&
    (where.paidWithCredits === undefined || row.paidWithCredits === where.paidWithCredits));
  const prisma = {
    user: { findUnique: async () => ({ id: "user", createdAt: anchor, subscription: null }) },
    tokenUsage: {
      aggregate: async ({ where }: { where: UsageFilter }) => ({
        _sum: { coutMicros: selected(where).reduce((sum, row) => sum + row.coutMicros, 0) },
      }),
      count: async ({ where }: { where: UsageFilter }) => selected(where).length,
      create: async ({ data }: { data: Partial<UsageRow> }) => {
        const row = { userId: "user", createdAt: now, source: "PINAI", kind: "CHAT", coutMicros: 0, paidWithCredits: false, ...data };
        rows.push(row);
        return row;
      },
    },
    imageQuotaAdjustment: { aggregate: async () => ({ _sum: { delta: -1 } }) },
  };
  const usage = load<typeof UsageModule>("./usage.ts", {
    "server-only": {},
    "next/cache": { unstable_cache: (fn: unknown) => fn },
    "@/lib/cache": { TAGS: { plans: "plans" } },
    "@/lib/image-quota": images,
    "@/lib/budget-rules": budget,
    "@/lib/dates": dates,
    "@/lib/env": { nombreEnv: (_name: string, fallback: number) => fallback },
    "@/lib/prisma": { prisma },
    "@/lib/journal": { journal: { erreur: () => assert.fail("Usage write failed") } },
    "@/lib/entitlement": { resolveUserEntitlement: async () => ({ plan: { name: "Lite", budgetMensuelCents: 100, imageQuota: 4 } }) },
  });
  return { rows, usage, prisma, now };
}

test("le quota inclut les appels du forfait et les corrections, jamais les crédits API ou PinCode", async () => {
  const { usage } = fixture();
  const quota = await usage.quotaFor("user");
  assert.equal(quota.used, 20_000);
  assert.equal(quota.limit, budget.budgetDuCycle(100));
  assert.equal(quota.exceeded, false);
  assert.equal(quota.percent, 9);
});

test("le pourcentage garde du disponible tant qu'il reste du budget", async () => {
  const { usage, rows, now } = fixture();
  const limit = budget.budgetDuCycle(100);
  rows.splice(0, rows.length, { userId: "user", createdAt: now, source: "PINAI", kind: "CHAT", coutMicros: limit - 1, paidWithCredits: false });
  assert.equal((await usage.quotaFor("user")).percent, 99);
  assert.equal((await usage.quotaFor("user")).exceeded, false);
  rows[0].coutMicros = limit;
  assert.equal((await usage.quotaFor("user")).percent, 100);
  assert.equal((await usage.quotaFor("user")).exceeded, true);
});

test("l'enregistrement distingue le produit appelant de la bourse utilisée", async () => {
  const { usage, rows } = fixture();
  const counts = { promptTokens: 20, completionTokens: 10, totalTokens: 30, estimated: false, coutMicros: 1234 };
  for (const source of ["PINAI", "PINCODE", "API", "INTEGRATION"] as const) {
    await usage.recordUsage("user", "CHAT", "model", counts, 7, source);
    const row = rows.at(-1)!;
    assert.equal(row.paidWithCredits, source === "API" || source === "INTEGRATION");
    assert.equal(row.coutMicros, 1234);
  }
  await usage.recordUsage("user", "CHAT", "model", counts, 7, "PINCODE", 0, true);
  assert.equal(rows.at(-1)!.source, "PINCODE");
  assert.equal(rows.at(-1)!.paidWithCredits, true);
});

test("remettre le quota à zéro ne rembourse pas les appels déjà payés aux crédits", async () => {
  const { usage, rows, prisma } = fixture();
  const { POST } = load<{ POST: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response> }>(
    "../app/api/admin/users/[id]/usage/route.ts", {
      zod: { z },
      "@/lib/admin": { requireAdmin: async () => ({}) },
      "@/lib/budget-rules": budget,
      "@/lib/prisma": { prisma },
      "@/lib/usage": usage,
    },
  );
  const response = await POST(new Request("https://test.invalid/usage", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "zero" }),
  }), { params: Promise.resolve({ id: "user" }) });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.applique, -20_000);
  assert.equal(body.quota.used, 0);
  assert.equal(rows.at(-1)!.kind, "AJUSTEMENT");
  assert.equal(rows.at(-1)!.paidWithCredits, false);
  assert.equal(rows.filter((row) => row.paidWithCredits).length, 2);
});

test("les images payées aux crédits ne réduisent pas les images incluses", async () => {
  const { usage, rows, now } = fixture();
  rows.push(
    { userId: "user", createdAt: now, source: "PINAI", kind: "IMAGE", coutMicros: 100, paidWithCredits: false },
    { userId: "user", createdAt: now, source: "PINAI", kind: "IMAGE", coutMicros: 100, paidWithCredits: false },
    { userId: "user", createdAt: now, source: "API", kind: "IMAGE", coutMicros: 100, paidWithCredits: true },
  );
  const quota = await usage.imageQuotaFor("user");
  assert.equal(quota.used, 1);
  assert.equal(quota.remaining, 3);
});
