import assert from "node:assert/strict";
import test from "node:test";

import {
  blockedTestCoversName,
  blockedTestHasTask,
  blockedTestHistoryMatches,
  blockedTestIsActive,
  resultMatchesBlockedQuery,
  blockedTestMatchesSearch,
  blockedTestWriteSchema,
  formatSearchChips,
  parseSearchChips,
  blockedTestsForRuns,
  branchFilterAccepts,
  parseBlockedTasks,
  relatedBlockedTestEvents,
  replaceShortTestName,
  shortTestName,
  trackerIssueKey,
  type BlockedTest,
  type BlockedTestHistoryItem,
} from "./blocked-tests.js";

const sample: BlockedTest = {
  id: "11111111-1111-4111-8111-111111111111",
  projectId: 1,
  fullName: "com.lab.LoginTest.shouldOpen",
  shortName: "shouldOpen",
  testcaseId: "C12",
  tmsTask: "QA-9",
  comment: "flaky",
  branchFilter: "main",
  team: "core",
  allowTrialRuns: false,
  blockDate: "2026-12-19T10:00:00.000Z",
  commentAuthorId: "user-1",
  commentAuthorName: "Arthur Pendragon",
};

test("a blocked test write requires a full name", () => {
  assert.equal(blockedTestWriteSchema.safeParse({ fullName: "  " }).success, false);
  assert.equal(blockedTestWriteSchema.parse({ fullName: " LoginTest.shouldOpen " }).fullName, "LoginTest.shouldOpen");
});

test("the short name is the last segment of the full name", () => {
  assert.equal(shortTestName("com.lab.LoginTest.shouldOpen"), "shouldOpen");
  assert.equal(shortTestName("LoginTest#shouldOpen"), "shouldOpen");
  assert.equal(shortTestName("shouldOpen"), "shouldOpen");
  assert.equal(shortTestName("tests/qamelot_debug/test_qamelot_debug.py::test_qamelot_debug_pass"), "test_qamelot_debug_pass");
});

test("editing the short name replaces only the last segment", () => {
  assert.equal(replaceShortTestName("com.lab.LoginTest.shouldOpen", "shouldOpen", "shouldClose"), "com.lab.LoginTest.shouldClose");
  assert.equal(replaceShortTestName("shouldOpen", "shouldOpen", "shouldClose"), "shouldClose");
});

test("runs can skip tests that allow trial runs", () => {
  const trial = { ...sample, id: "22222222-2222-4222-8222-222222222222", allowTrialRuns: true };
  assert.deepEqual(
    blockedTestsForRuns([sample, trial], true).map((item) => item.id),
    [sample.id],
  );
  assert.equal(blockedTestsForRuns([sample, trial]).length, 2);
});

test("a tracker browse URL becomes the issue key", () => {
  assert.equal(trackerIssueKey("https://jira.lab.next-on.pro/browse/QAAUTO-76"), "QAAUTO-76");
  assert.equal(trackerIssueKey("QAAUTO-76"), "QAAUTO-76");
});

test("a branch search matches all-branch blocks and wildcard templates", () => {
  assert.equal(branchFilterAccepts("", "release/123"), true);
  assert.equal(branchFilterAccepts("release*", "release/123"), true);
  assert.equal(branchFilterAccepts("main", "release/123"), false);
  assert.equal(branchFilterAccepts("+:*\n-:release*", "release/123"), false);
  assert.equal(parseBlockedTasks("QAAUTO-76, QA-9").join(","), "QAAUTO-76,QA-9");
  assert.equal(blockedTestHasTask({ tmsTask: "QAAUTO-76\nQA-9" }, "QA-9"), true);
  assert.equal(
    blockedTestMatchesSearch({ ...sample, branchFilter: "release*", tmsTask: "QA-9" }, "release/123"),
    true,
  );
  assert.equal(blockedTestMatchesSearch({ ...sample, branchFilter: "", team: "core" }, "release/123"), true);
  assert.equal(blockedTestMatchesSearch(sample, "core"), true);
  assert.equal(blockedTestMatchesSearch(sample, "QA-9", "QA-9"), true);
  assert.equal(blockedTestMatchesSearch(sample, "", "QA-1"), false);
  assert.deepEqual(parseSearchChips("core, main branch\nQA-9"), ["core", "main branch", "QA-9"]);
  assert.equal(formatSearchChips(["core", "main branch"]), "core, main branch");
  assert.equal(blockedTestMatchesSearch(sample, "core, main"), true);
  assert.equal(blockedTestMatchesSearch(sample, "core, missing"), false);
  assert.equal(blockedTestMatchesSearch(sample, "flaky comment"), false);
});

test("history filter and related events use the blocked test fields", () => {
  const event: BlockedTestHistoryItem = {
    id: "33333333-3333-4333-8333-333333333333",
    projectId: 1,
    date: sample.blockDate,
    event: "block",
    authorId: "user-1",
    authorName: "Arthur Pendragon",
    blockedTest: sample,
  };
  assert.equal(blockedTestHistoryMatches(event, "qa-9"), true);
  assert.equal(blockedTestHistoryMatches(event, "pendragon"), true);
  assert.equal(blockedTestHistoryMatches(event, "qa-9, pendragon"), true);
  assert.equal(blockedTestHistoryMatches(event, "qa-9, missing"), false);
  assert.equal(blockedTestHistoryMatches(event, "missing"), false);
  assert.equal(relatedBlockedTestEvents([event], sample).length, 1);
  assert.equal(blockedTestIsActive([sample], sample), true);
});

test("a function block covers every parameter set and a param block covers only itself", () => {
  const functionBlock = { ...sample, fullName: "tests/a.py::test_params", shortName: "test_params", testcaseId: "QD5" };
  const paramBlock = {
    ...sample,
    id: "22222222-2222-4222-8222-222222222222",
    fullName: "tests/a.py::test_params[fail]",
    shortName: "test_params[fail]",
    testcaseId: "QD5",
  };
  const passCase = { testcaseId: "QD5", fullName: "tests/a.py::test_params[pass]", shortName: "test_params[pass]" };
  const failCase = { testcaseId: "QD5", fullName: "tests/a.py::test_params[fail]", shortName: "test_params[fail]" };
  assert.equal(blockedTestCoversName(functionBlock.fullName, passCase.fullName), true);
  assert.equal(blockedTestIsActive([functionBlock], passCase), true);
  assert.equal(blockedTestIsActive([paramBlock], failCase), true);
  assert.equal(blockedTestIsActive([paramBlock], passCase), false);
});

test("blocked result filter keeps quarantined or free tests", () => {
  const free = { testcaseId: "QD1", fullName: "tests/a.py::test_pass", shortName: "test_pass" };
  assert.equal(resultMatchesBlockedQuery([sample], sample, undefined), true);
  assert.equal(resultMatchesBlockedQuery([sample], sample, "true"), true);
  assert.equal(resultMatchesBlockedQuery([sample], sample, "false"), false);
  assert.equal(resultMatchesBlockedQuery([sample], free, "true"), false);
  assert.equal(resultMatchesBlockedQuery([sample], free, "false"), true);
});
