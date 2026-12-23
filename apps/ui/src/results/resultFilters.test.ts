import assert from "node:assert/strict";
import test from "node:test";

import {
  clearResultFilter,
  clearResultSearch,
  resultFilterChips,
  toggleListValue,
  withResultBlocked,
  withResultResolutions,
  withResultRunnerThread,
  withResultSearch,
  withResultStatuses,
} from "./resultFilters.ts";

test("active result filters become compact chips", () => {
  assert.deepEqual(
    resultFilterChips({
      statuses: ["FAILURE", "SUCCESS"],
      resolutions: ["Unreviewed", "Bug"],
      runner: "runner-a",
      thread: "Thread 0",
      retried: "true",
      blocked: "true",
      skip: 0,
      limit: 200,
    }),
    [
      { key: "status", label: "Failed, Passed" },
      { key: "review", label: "Unreviewed, Bug" },
      { key: "runner", label: "runner-a / Thread 0" },
      { key: "retried", label: "Retried" },
      { key: "blocked", label: "Blocked" },
    ],
  );
});

test("clearing one chip leaves the other filters in place", () => {
  const next = clearResultFilter(
    { statuses: ["FAILURE"], runner: "runner-a", resolutions: [], skip: 4, limit: 200 },
    "status",
  );
  assert.deepEqual(next.statuses, []);
  assert.equal(next.runner, "runner-a");
  assert.equal(next.skip, 0);
});

test("clearing search keeps the other result filters", () => {
  const typed = withResultSearch({ statuses: ["FAILURE"], resolutions: [], skip: 4, limit: 200 }, "login");
  assert.equal(typed.search, "login");
  assert.equal(typed.skip, 0);
  const next = clearResultSearch(typed);
  assert.equal(next.search, "");
  assert.deepEqual(next.statuses, ["FAILURE"]);
  assert.equal(next.skip, 0);
});

test("status and review filters keep every selected value", () => {
  const statuses = withResultStatuses({ statuses: [], resolutions: [], skip: 3, limit: 200 }, ["FAILURE", "SKIPPED"]);
  assert.deepEqual(statuses.statuses, ["FAILURE", "SKIPPED"]);
  const review = withResultResolutions(statuses, ["BrokenTest", "EnvironmentProblem"]);
  assert.deepEqual(review.resolutions, ["BrokenTest", "EnvironmentProblem"]);
  assert.deepEqual(toggleListValue(review.resolutions, "BrokenTest"), ["EnvironmentProblem"]);
});

test("review chips use the visible resolution names", () => {
  assert.deepEqual(
    resultFilterChips({
      statuses: [],
      resolutions: ["PassedLocally", "BrokenTest", "EnvironmentProblem"],
      skip: 0,
      limit: 200,
    }),
    [{ key: "review", label: "Passed locally, Broken test, Environment problem" }],
  );
});

test("blocked filter chips and clear keep the other result filters", () => {
  assert.deepEqual(
    resultFilterChips({ statuses: [], resolutions: [], blocked: "false", skip: 0, limit: 200 }),
    [{ key: "blocked", label: "Unblocked" }],
  );
  const blocked = withResultBlocked({ statuses: ["FAILURE"], resolutions: [], skip: 3, limit: 200 }, "true");
  assert.equal(blocked.blocked, "true");
  assert.deepEqual(blocked.statuses, ["FAILURE"]);
  assert.equal(blocked.skip, 0);
  const cleared = clearResultFilter(blocked, "blocked");
  assert.equal(cleared.blocked, undefined);
  assert.deepEqual(cleared.statuses, ["FAILURE"]);
});

test("a runner filter can stay on the runner or narrow to one thread", () => {
  const runner = withResultRunnerThread({ statuses: [], resolutions: [], skip: 2, limit: 200 }, "runner-a");
  assert.equal(runner.runner, "runner-a");
  assert.equal(runner.thread, undefined);
  const thread = withResultRunnerThread(runner, "runner-a", "Thread 1");
  assert.equal(thread.thread, "Thread 1");
  assert.equal(thread.skip, 0);
});
