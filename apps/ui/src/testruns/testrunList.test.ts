import assert from "node:assert/strict";
import test from "node:test";

import type { Testrun } from "@qamelot/contracts";

import {
  testrunCardEnvironment,
  testrunCardProgress,
  testrunCardTiming,
  testrunListQuery,
  testrunNeedsPoll,
  toggleTestrunField,
  toggleTestrunStatus,
} from "./testrunList.ts";

const created: Testrun = {
  id: "6178000000",
  projectId: 1,
  status: "CREATED",
  branch: "dev",
  commit: "",
  environment: "stage",
  retries: 1,
  parallelThreads: 4,
  params: [],
  tags: ["smoke"],
  runners: [],
  testsCount: 0,
  successCount: 0,
  failsCount: 0,
  createdAt: "2026-12-19T19:00:00.000Z",
  startedAt: null,
  endedAt: null,
  durationMs: null,
};

test("created cards show the creation time and later cards show the start", () => {
  const createdTiming = testrunCardTiming(created);
  assert.equal(createdTiming.primaryLabel, "Created");
  assert.equal(createdTiming.endedValue, "");
  const started = testrunCardTiming({
    ...created,
    status: "PROCESSING",
    startedAt: "2026-12-19T19:04:00.000Z",
  });
  assert.equal(started.primaryLabel, "Started");
  assert.notEqual(started.primaryValue, createdTiming.primaryValue);
});

test("progress and environment stay on the same card columns", () => {
  const progress = testrunCardProgress({ ...created, testsCount: 12, successCount: 7, failsCount: 1 });
  assert.equal(progress.label, "8/12");
  assert.equal(progress.widths.success + progress.widths.fails + progress.widths.rest, 220);
  assert.deepEqual(testrunCardEnvironment(created), {
    branch: "dev",
    commit: "—",
    environment: "stage",
    runners: 0,
    threads: 4,
    retries: 1,
  });
  const wide = testrunCardProgress({ ...created, testsCount: 1200, successCount: 1100, failsCount: 80 });
  assert.equal(wide.widths.success + wide.widths.fails + wide.widths.rest, 220);
});

test("card clicks toggle the same filters the search bar uses", () => {
  const filter = { statuses: [], branch: "", commit: "", environment: "", tag: "" };
  assert.deepEqual(toggleTestrunStatus(filter, "FINISHED").statuses, ["FINISHED"]);
  assert.equal(toggleTestrunField(filter, "branch", "dev").branch, "dev");
  assert.equal(toggleTestrunField({ ...filter, branch: "dev" }, "branch", "dev").branch, "");
  assert.equal(toggleTestrunField(filter, "tag", "smoke").tag, "smoke");
  assert.equal(toggleTestrunField(filter, "environment", "stage").environment, "stage");
  assert.equal(toggleTestrunField({ ...filter, commit: "deadbee" }, "commit", "deadbee").commit, "");
  assert.deepEqual(testrunListQuery({ ...filter, statuses: ["CREATED"], tag: "smoke" }, 50, 50), {
    statuses: ["CREATED"],
    branch: undefined,
    commit: undefined,
    environment: undefined,
    tag: "smoke",
    skip: 50,
    limit: 50,
  });
  assert.equal(testrunNeedsPoll([created]), true);
  assert.equal(testrunNeedsPoll([{ ...created, status: "FINISHED" }]), false);
});
