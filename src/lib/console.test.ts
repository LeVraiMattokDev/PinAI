import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import ts from "typescript";
import { tarifePourLAPI } from "./credits-rules";

function consoleWithDatabase(prisma: unknown) {
  const source = readFileSync(new URL("./console.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const loaded = { exports: {} };
  const dependencies: Record<string, unknown> = {
    "server-only": {},
    "@/lib/prisma": { prisma },
    "@/lib/credits": { soldeDeCredits: async () => 1_000_000 },
    "@/lib/credits-rules": { tarifePourLAPI },
  };
  const execute = new Script(`(function(require, module, exports) { ${outputText}\n})`).runInNewContext({ Date });
  execute((id: string) => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`);
    return dependencies[id];
  }, loaded, loaded.exports);
  return loaded.exports as typeof import("./console");
}

test("credit reports include PinCode API usage without including its account quota usage", async () => {
  const records = [
    { source: "PINCODE", paidWithCredits: true, price: 1_350 },
    { source: "API", paidWithCredits: true, price: 650 },
    { source: "PINCODE", paidWithCredits: false, price: 0 },
  ];
  const service = consoleWithDatabase({
    tokenUsage: {
      groupBy: async ({ where }: { where: { userId: string; paidWithCredits?: boolean; source?: unknown } }) => {
        assert.equal(where.userId, "user");
        assert.equal(where.paidWithCredits, true);
        assert.equal(where.source, undefined);
        const selected = records.filter((row) => row.paidWithCredits === where.paidWithCredits);
        return [{ model: "private-model", _count: { _all: selected.length }, _sum: { promptTokens: 100, completionTokens: 50, prixMicros: selected.reduce((sum, row) => sum + row.price, 0) } }];
      },
    },
    persona: { findMany: async () => [{ model: "private-model", name: "Hare 1" }] },
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const sql = strings.join("?");
      assert.match(sql, /"paidWithCredits" = true/);
      assert.doesNotMatch(sql, /source\s+IN/);
      assert.equal(values[0], "user");
      return [{ jour: new Date("2026-09-19T00:00:00Z"), total: 2_000n }];
    },
  });
  const summary = await service.etatDeLaConsole("user");
  assert.equal(summary.appels30, 2);
  assert.equal(summary.depense30, 2_000);
  assert.equal(summary.assistants[0].nom, "Hare 1");
  assert.equal(summary.jours[0].prixMicros, 2_000);
  assert.doesNotMatch(JSON.stringify(summary), /private-model/);
});
