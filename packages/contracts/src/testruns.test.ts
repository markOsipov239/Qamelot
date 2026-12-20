import assert from "node:assert/strict";
import test from "node:test";

import {
  currentTestrunMicros,
  emptyTestrunFilter,
  formatTestrunDuration,
  parseTestrunStatuses,
  testrunEnvironmentFromParams,
  testrunIdFromMicros,
  testrunIntParam,
  testrunMatchesFilter,
  testrunPrimaryInstant,
  testrunProgressLabel,
  testrunProgressWidths,
  testrunThreadCount,
} from "./testruns.js";

test("testrun id is a numeric slice of the microsecond timestamp", () => {
  const micros = currentTestrunMicros(1_766_178_000_000, 123);
  assert.equal(micros, 1_766_178_000_000_123n);
  const id = testrunIdFromMicros(micros);
  assert.equal(id, "6178000000");
  assert.match(id, /^\d{10}$/);
});

test("created runs keep the creation instant, later statuses use the start", () => {
  assert.deepEqual(
    testrunPrimaryInstant({
      status: "CREATED",
      createdAt: "2026-12-19T19:00:00.000Z",
      startedAt: null,
    }),
    { kind: "created", at: "2026-12-19T19:00:00.000Z" },
  );
  assert.deepEqual(
    testrunPrimaryInstant({
      status: "PROCESSING",
      createdAt: "2026-12-19T19:00:00.000Z",
      startedAt: "2026-12-19T19:04:00.000Z",
    }),
    { kind: "started", at: "2026-12-19T19:04:00.000Z" },
  );
});

test("progress widths stay on a fixed bar and labels show done over planned", () => {
  assert.deepEqual(testrunProgressWidths({ testsCount: 0, successCount: 0, failsCount: 0 }, 220), {
    success: 0,
    fails: 0,
    rest: 220,
  });
  const widths = testrunProgressWidths({ testsCount: 10, successCount: 6, failsCount: 2 }, 220);
  assert.equal(widths.success + widths.fails + widths.rest, 220);
  assert.equal(testrunProgressLabel({ testsCount: 10, successCount: 6, failsCount: 2 }), "8/10");
  assert.equal(testrunProgressLabel({ testsCount: 10, successCount: 8, failsCount: 2 }), "10");
});

test("duration is compact hours and minutes", () => {
  assert.equal(formatTestrunDuration(null), "");
  assert.equal(formatTestrunDuration(12 * 60_000), "12m");
  assert.equal(formatTestrunDuration(64 * 60_000), "1h 04m");
});

test("filter matches status, branch, commit, environment and tag", () => {
  const run = {
    status: "FINISHED" as const,
    branch: "dev",
    commit: "abc1234",
    environment: "stage",
    tags: ["smoke", "nightly"],
  };
  assert.equal(testrunMatchesFilter(run, emptyTestrunFilter()), true);
  assert.equal(testrunMatchesFilter(run, { ...emptyTestrunFilter(), statuses: ["CREATED"] }), false);
  assert.equal(testrunMatchesFilter(run, { ...emptyTestrunFilter(), branch: "dev", tag: "smoke" }), true);
  assert.equal(testrunMatchesFilter(run, { ...emptyTestrunFilter(), tag: "ios" }), false);
});

test("status query accepts hub names and environment comes from the form role", () => {
  assert.deepEqual(parseTestrunStatuses("created, PROCESSING, nope"), ["CREATED", "PROCESSING"]);
  assert.equal(
    testrunEnvironmentFromParams(
      [
        { name: "ENV", value: "stage" },
        { name: "SUITE", value: "smoke" },
      ],
      [
        { name: "ENV", role: "environment" },
        { name: "SUITE", role: "other" },
      ],
    ),
    "stage",
  );
  assert.equal(testrunIntParam([{ name: "RETRIES", value: "2" }], ["RETRIES"], 1), 2);
  assert.equal(testrunThreadCount({ parallelThreads: 4, runners: [{ name: "runner-a", threads: ["t1", "t2"] }] }), 2);
});
