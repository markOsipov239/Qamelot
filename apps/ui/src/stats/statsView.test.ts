import assert from "node:assert/strict";
import test from "node:test";

import type { TestStatsRow } from "@qamelot/contracts";

import {
  daysAgo,
  daysAgoLabel,
  formatStatsDate,
  formatTestDuration,
  indexStatsRows,
  nextStatsSort,
  sortStatsRows,
  statsHistoryHref,
  statsRowMatchesId,
  successRatePercent,
} from "./statsView.ts";

function row(partial: Partial<TestStatsRow> & Pick<TestStatsRow, "fullName" | "shortName">): TestStatsRow {
  return {
    index: 1,
    testcaseId: partial.shortName,
    avgAttempts: 1,
    avgDurationMs: 1000,
    successRate: 1,
    successRuns: 1,
    lastStatus: "SUCCESS",
    lastRunId: "1",
    lastSuccessRunId: "1",
    lastRunAt: "2026-12-20T12:00:00.000Z",
    lastSuccessAt: "2026-12-20T12:00:00.000Z",
    runs: 1,
    ...partial,
  };
}

test("duration renders as hours, minutes and seconds and sorts by milliseconds", () => {
  assert.equal(formatTestDuration(172_000), "2m 52s");
  assert.equal(formatTestDuration(5_000), "5s");
  assert.equal(formatTestDuration(3_723_000), "1h 2m 3s");
  const sorted = sortStatsRows(
    indexStatsRows([
      row({ fullName: "b", shortName: "b", avgDurationMs: 172_000 }),
      row({ fullName: "a", shortName: "a", avgDurationMs: 9_000 }),
    ]),
    { field: "avgDuration", ascending: true },
  );
  assert.deepEqual(
    sorted.map((item) => item.shortName),
    ["a", "b"],
  );
});

test("success rate percent and last-run age stay numeric for sorting", () => {
  assert.equal(formatStatsDate("2026-12-20T15:07:45.620Z"), "20.12.2026");
  assert.equal(successRatePercent(0.5), 50);
  assert.equal(daysAgo("2026-12-18T12:00:00.000Z", Date.parse("2026-12-20T12:00:00.000Z")), 2);
  assert.equal(daysAgoLabel(1), "1 day");
  assert.equal(daysAgoLabel(2), "2 days");
  const sorted = sortStatsRows(
    indexStatsRows([
      row({ fullName: "late", shortName: "late", lastRunAt: "2026-12-20T12:00:00.000Z" }),
      row({ fullName: "early", shortName: "early", lastRunAt: "2026-12-10T12:00:00.000Z" }),
      row({ fullName: "none", shortName: "none", lastRunAt: null }),
    ]),
    { field: "lastRun", ascending: true },
  );
  assert.deepEqual(
    sorted.map((item) => item.shortName),
    ["early", "late", "none"],
  );
});

test("clicking a column name toggles sort and keeps the original row numbers", () => {
  assert.deepEqual(nextStatsSort(null, "successRate"), { field: "successRate", ascending: true });
  assert.deepEqual(nextStatsSort({ field: "successRate", ascending: true }, "successRate"), {
    field: "successRate",
    ascending: false,
  });
  const numbered = indexStatsRows([
    row({ fullName: "b", shortName: "b", successRate: 0.2, successRuns: 1, runs: 5 }),
    row({ fullName: "a", shortName: "a", successRate: 0.8, successRuns: 4, runs: 5 }),
  ]);
  const sorted = sortStatsRows(numbered, { field: "successRate", ascending: false });
  assert.deepEqual(
    sorted.map((item) => [item.shortName, item.index]),
    [
      ["a", 2],
      ["b", 1],
    ],
  );
});

test("stats history href prefers the testcase id and falls back to the full name", () => {
  assert.equal(statsHistoryHref(7, "QD2", "tests/fail.py::test_fail"), "/projects/7/stats/QD2");
  assert.equal(
    statsHistoryHref(7, "  ", "tests/fail.py::test_fail"),
    "/projects/7/stats/tests%2Ffail.py%3A%3Atest_fail",
  );
  assert.equal(statsRowMatchesId({ testcaseId: "QD2", fullName: "tests/fail.py::test_fail" }, "QD2"), true);
  assert.equal(statsRowMatchesId({ testcaseId: "QD2", fullName: "tests/fail.py::test_fail" }, "tests/fail.py::test_fail"), true);
  assert.equal(statsRowMatchesId({ testcaseId: "QD2", fullName: "tests/fail.py::test_fail" }, "QD1"), false);
});
