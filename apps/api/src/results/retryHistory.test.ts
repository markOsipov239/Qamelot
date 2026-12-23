import assert from "node:assert/strict";
import test from "node:test";

import { historyAfterStatusWrite, historyAfterStepsWrite, visibleRetryHistory } from "./retryHistory.js";

const processing = {
  at: "2026-12-20T15:07:45.534Z",
  status: "PROCESSING" as const,
  durationMs: null,
  message: "",
  runner: "stats-seed",
  thread: "Thread 0",
};

const passed = {
  at: "2026-12-20T15:07:45.620Z",
  status: "SUCCESS" as const,
  durationMs: 13300,
  message: "",
  runner: "stats-seed",
  thread: "Thread 0",
};

test("saving steps keeps the existing status history", () => {
  assert.deepEqual(historyAfterStepsWrite([processing, passed]), [processing, passed]);
  assert.deepEqual(historyAfterStepsWrite(null), []);
});

test("a status write appends one history item", () => {
  assert.deepEqual(historyAfterStatusWrite([processing], passed), [processing, passed]);
});

test("visible history hides a repeated Passed written after steps", () => {
  const repeated = { ...passed, at: "2026-12-20T15:07:45.629Z" };
  assert.deepEqual(visibleRetryHistory([processing, passed, repeated]), [processing, passed]);
});
