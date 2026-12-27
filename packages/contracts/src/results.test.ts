import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTestResultTree,
  claimBatchCount,
  duplicateRunnerTestNames,
  normalizeTestcaseKey,
  groupRunnerThreads,
  normalizeQaResolution,
  normalizeStepDurationMs,
  parseQaResolutions,
  parseTestResultStatuses,
  testResultBaseName,
  testResultParamSuffix,
  testResultTreeNodeKind,
  testResultTreePath,
} from "./results.js";

test("parseTestResultStatuses keeps known statuses", () => {
  assert.deepEqual(parseTestResultStatuses("failure, SUCCESS, nope"), ["FAILURE", "SUCCESS"]);
});

test("parseQaResolutions keeps known review results", () => {
  assert.deepEqual(parseQaResolutions("Bug, Unreviewed, nope"), ["Bug", "Unreviewed"]);
});

test("step duration prefers milliseconds and otherwise treats duration as seconds", () => {
  assert.equal(normalizeStepDurationMs(1500, 9), 1500);
  assert.equal(normalizeStepDurationMs(undefined, 2), 2000);
  assert.equal(normalizeStepDurationMs("", 0.4), 400);
  assert.equal(normalizeStepDurationMs(undefined, undefined), 0);
});

test("old review names map onto the current resolutions", () => {
  assert.equal(normalizeQaResolution("NeedRepair"), "BrokenTest");
  assert.equal(normalizeQaResolution("TechProblem"), "EnvironmentProblem");
  assert.deepEqual(parseQaResolutions("NeedRepair, TechProblem, Passed locally"), [
    "BrokenTest",
    "EnvironmentProblem",
    "PassedLocally",
  ]);
});

test("runner facets group threads under each runner", () => {
  assert.deepEqual(
    groupRunnerThreads([
      { runner: "runner-b", thread: "Thread 1" },
      { runner: "runner-a", thread: "Thread 0" },
      { runner: "runner-a", thread: "Thread 1" },
      { runner: "", thread: "Thread 2" },
    ]),
    [
      { runner: "runner-a", threads: ["Thread 0", "Thread 1"] },
      { runner: "runner-b", threads: ["Thread 1"] },
    ],
  );
});

test("testcase keys drop wrapping quotes from runner ids", () => {
  assert.equal(normalizeTestcaseKey('"QD1"'), "QD1");
  assert.equal(normalizeTestcaseKey(" C12 "), "C12");
});

test("tree path splits packages, files and test names", () => {
  assert.deepEqual(testResultTreePath("tests/nscards/test_login.py::LoginTest::test_ok"), [
    "tests",
    "nscards",
    "test_login.py",
    "LoginTest",
    "test_ok",
  ]);
  assert.deepEqual(testResultTreePath("tests.stats.CatalogTest.shouldLoadItems"), [
    "tests",
    "stats",
    "CatalogTest",
    "shouldLoadItems",
  ]);
  assert.deepEqual(testResultTreePath("tests/a.py::test_params[fail]"), [
    "tests",
    "a.py",
    "test_params",
    "[fail]",
  ]);
  assert.equal(testResultBaseName("tests/a.py::test_params[fail]"), "tests/a.py::test_params");
  assert.equal(testResultParamSuffix("tests/a.py::test_params[fail]"), "[fail]");
});

test("flat results become a tree by location", () => {
  const tree = buildTestResultTree([
    {
      id: "11111111-1111-4111-8111-111111111111",
      projectId: 1,
      testRunId: "1",
      testcaseId: "C1",
      caseId: null,
      fullName: "tests/a.py::test_one",
      shortName: "test_one",
      title: "one",
      status: "SUCCESS",
      attempts: 1,
      durationMs: 10,
      expectedDurationMs: 30_000,
      message: "",
      runner: "r",
      thread: "t",
      tags: [],
      reviewed: false,
      resolution: "Unreviewed",
      testcaseExportedAt: null,
      startedAt: null,
      endedAt: null,
    },
  ]);
  assert.equal(tree[0]?.name, "tests");
  assert.equal(tree[0]?.children[0]?.children[0]?.result?.fullName, "tests/a.py::test_one");
});

test("parameter sets group under the base test name", () => {
  const tree = buildTestResultTree([
    {
      id: "11111111-1111-4111-8111-111111111111",
      projectId: 1,
      testRunId: "1",
      testcaseId: "C1",
      caseId: null,
      fullName: "tests/a.py::test_params[pass]",
      shortName: "test_params[pass]",
      title: "params",
      status: "SUCCESS",
      attempts: 1,
      durationMs: 10,
      expectedDurationMs: 30_000,
      message: "",
      runner: "r",
      thread: "t",
      tags: [],
      reviewed: false,
      resolution: "Unreviewed",
      testcaseExportedAt: null,
      startedAt: null,
      endedAt: null,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      projectId: 1,
      testRunId: "1",
      testcaseId: "C1",
      caseId: null,
      fullName: "tests/a.py::test_params[fail]",
      shortName: "test_params[fail]",
      title: "params",
      status: "FAILURE",
      attempts: 1,
      durationMs: 10,
      expectedDurationMs: 30_000,
      message: "",
      runner: "r",
      thread: "t",
      tags: [],
      reviewed: false,
      resolution: "Unreviewed",
      testcaseExportedAt: null,
      startedAt: null,
      endedAt: null,
    },
  ]);
  const group = tree[0]?.children[0]?.children[0];
  assert.equal(group?.name, "test_params");
  assert.equal(group?.result, null);
  assert.deepEqual(
    group?.children.map((child) => child.name),
    ["[pass]", "[fail]"],
  );
  assert.equal(group?.children[1]?.result?.fullName, "tests/a.py::test_params[fail]");
});

test("tree nodes are folders, files, classes or tests", () => {
  assert.equal(testResultTreeNodeKind({ name: "auth", result: null, children: [{} as never] }), "folder");
  assert.equal(testResultTreeNodeKind({ name: "test_login.py", result: null, children: [{} as never] }), "file");
  assert.equal(testResultTreeNodeKind({ name: "LoginTest", result: null, children: [{} as never] }), "class");
  assert.equal(
    testResultTreeNodeKind({
      name: "test_ok",
      result: { fullName: "tests/a.py::test_ok" } as never,
      children: [],
    }),
    "test",
  );
  assert.equal(
    testResultTreeNodeKind({
      name: "test_params",
      result: null,
      children: [{ name: "[pass]" } as never],
    }),
    "test",
  );
});

test("duplicate runner names are reported once", () => {
  assert.deepEqual(duplicateRunnerTestNames(["a", "b", "a", "a"]), ["a"]);
  assert.deepEqual(duplicateRunnerTestNames(["tests/a.py::test_params[pass]", "tests/a.py::test_params[fail]"]), []);
});

test("requested batch size is honored up to remaining tests", () => {
  assert.equal(
    claimBatchCount({
      requested: 5,
      remainingCount: 3,
      remainingDurationMs: 90_000,
      activeThreads: 2,
      nextDurationMs: 30_000,
    }),
    3,
  );
});

test("auto batch gives at least one test and balances remaining work", () => {
  assert.equal(
    claimBatchCount({
      requested: 0,
      remainingCount: 10,
      remainingDurationMs: 300_000,
      activeThreads: 2,
      nextDurationMs: 30_000,
    }),
    5,
  );
  assert.equal(
    claimBatchCount({
      requested: 0,
      remainingCount: 4,
      remainingDurationMs: 120_000,
      activeThreads: 3,
      nextDurationMs: 90_000,
    }),
    1,
  );
});
