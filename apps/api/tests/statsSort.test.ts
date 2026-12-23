import assert from "node:assert/strict";
import test from "node:test";
import { indexAndSortStatsRows } from "../src/results/statsSort.ts";

function row(fullName: string, duration: number, lastSuccessAt: string | null = null) {
  return {
    fullName, shortName: fullName, testcaseId: fullName, avgAttempts: 1, avgDurationMs: duration,
    successRate: 1, successRuns: 1, lastStatus: "SUCCESS", lastRunId: "run", lastSuccessRunId: null,
    lastRunAt: null, lastSuccessAt, runs: 1,
  };
}

test("sorts the entire dataset before pagination and keeps stable indices", () => {
  const rows = [row("c", 1), row("b", 3), row("a", 2)];
  const sorted = indexAndSortStatsRows(rows, { sort: "avgDuration", direction: "desc" });
  assert.deepEqual(sorted.slice(0, 2).map((r) => [r.fullName, r.index]), [["b", 2], ["a", 1]]);
  assert.deepEqual(sorted.slice(2).map((r) => r.fullName), ["c"]);
});

test("missing dates stay last in both directions and ties use the original index", () => {
  const rows = [row("c", 1), row("b", 1, "2026-01-01T00:00:00Z"), row("a", 1, "2026-01-01T00:00:00Z")];
  for (const direction of ["asc", "desc"] as const) {
    assert.deepEqual(indexAndSortStatsRows(rows, { sort: "lastSuccess", direction }).map((r) => r.fullName), ["a", "b", "c"]);
  }
  assert.deepEqual(indexAndSortStatsRows(rows, { sort: "index", direction: "desc" }).map((r) => r.fullName), ["c", "b", "a"]);
});
