import assert from "node:assert/strict";
import test from "node:test";

import type { BlockedTest, TestResultRetry } from "@qamelot/contracts";

import {
  blockedTestsForResult,
  resultIsQuarantined,
  defaultRetryAttempt,
  defaultStepsPanelWidth,
  findStepLogLine,
  readResultStepsHeight,
  stepsPanelHeightAfterDrag,
  formatResultDuration,
  logLineGutterPx,
  numberedSteps,
  orderedRetries,
  attachmentsSectionTitle,
  discussionSectionTitle,
  quarantineSectionTitle,
  quarantineTaskTooltip,
  quarantineTasksForBlockedTests,
  readResultListMode,
  readResultListWidth,
  resultListWidthAfterDrag,
  resultShowsReview,
  splitLogLines,
  truncateQuarantineTaskTitle,
  stepsPanelWidthAfterDrag,
  testcaseHref,
} from "./resultView.ts";

function retry(attempt: number): TestResultRetry {
  return {
    attempt,
    status: "SUCCESS",
    durationMs: 10,
    message: "",
    runner: "r",
    thread: "t",
    startedAt: null,
    endedAt: null,
    history: [],
    steps: [],
    attachments: [],
  };
}

test("try tabs go from the first try to the last and the last stays selected", () => {
  assert.deepEqual(
    orderedRetries([retry(2), retry(1)]).map((item) => item.attempt),
    [1, 2],
  );
  assert.equal(defaultRetryAttempt([retry(2), retry(1)]), 2);
});

test("a step click finds the matching log line and then the next one", () => {
  const log = ["boot", "Starting step 1.1: Open page", "ok", "Starting step 1.1: Open page again"].join("\n");
  assert.equal(findStepLogLine(log, "1.1", null), 1);
  assert.equal(findStepLogLine(log, "1.1", 1), 3);
  assert.equal(findStepLogLine(log, "9", null), null);
});

test("missing step ids become 1 and 1.1", () => {
  assert.deepEqual(
    numberedSteps([{ id: "", name: "Open", steps: [{ id: "", name: "Wait" }] }]).map((step) => [
      step.id,
      step.steps?.[0]?.id,
    ]),
    [["1", "1.1"]],
  );
});

test("result duration stays in milliseconds under a second and otherwise reads as minutes and seconds", () => {
  assert.equal(formatResultDuration(450), "450 ms");
  assert.equal(formatResultDuration(0), "0 ms");
  assert.equal(formatResultDuration(1000), "1s");
  assert.equal(formatResultDuration(125_000), "2m 5s");
  assert.equal(formatResultDuration(3_723_000), "1h 2m 3s");
});

test("the step panel starts at the needed width and stays within half of the split", () => {
  assert.equal(defaultStepsPanelWidth(240, 800), 240);
  assert.equal(defaultStepsPanelWidth(80, 800), 160);
  assert.equal(defaultStepsPanelWidth(500, 800), 400);
  assert.equal(defaultStepsPanelWidth(500, 280), 140);
  assert.equal(stepsPanelWidthAfterDrag(240, 300, 380, 800), 320);
  assert.equal(stepsPanelWidthAfterDrag(240, 300, 100, 800), 160);
  assert.equal(stepsPanelWidthAfterDrag(400, 300, 700, 800), 680);
});

test("the steps and logs panel can grow down and stays above the minimum height", () => {
  assert.equal(stepsPanelHeightAfterDrag(320, 400, 480), 400);
  assert.equal(stepsPanelHeightAfterDrag(320, 400, 200), 308);
  assert.equal(readResultStepsHeight({ getItem: () => "410" }, "qamelot.results.stepsHeight"), 410);
  assert.equal(readResultStepsHeight({ getItem: () => null }, "qamelot.results.stepsHeight"), null);
  assert.equal(readResultStepsHeight({ getItem: () => "120" }, "qamelot.results.stepsHeight"), 308);
});

test("log line numbers follow the original lines even when a row wraps", () => {
  assert.deepEqual(splitLogLines("one\nlong line that wraps\nthree"), ["one", "long line that wraps", "three"]);
  assert.equal(logLineGutterPx(9), 28);
  assert.equal(logLineGutterPx(100), 36);
});

test("the result list width stays inside its bounds and a stored value is reused", () => {
  assert.equal(resultListWidthAfterDrag(260, 400, 460), 320);
  assert.equal(resultListWidthAfterDrag(260, 400, 100), 220);
  assert.equal(readResultListWidth({ getItem: () => "410" }, "qamelot.results.listWidth"), 410);
  assert.equal(testcaseHref(7, "case-1"), "/projects/7/cases/case-1");
  assert.equal(testcaseHref(7, null), null);
});

test("review is shown only for a failed test", () => {
  assert.equal(resultShowsReview("FAILURE"), true);
  assert.equal(resultShowsReview("SUCCESS"), false);
  assert.equal(resultShowsReview("SKIPPED"), false);
});

test("quarantine tasks come from the blocked tests that cover the result", () => {
  const blocked: BlockedTest = {
    id: "11111111-1111-4111-8111-111111111111",
    projectId: 7,
    fullName: "tests/qamelot_debug/test_qamelot_debug.py::test_qamelot_debug_fail",
    shortName: "test_qamelot_debug_fail",
    testcaseId: "QD2",
    tmsTask: "QAAUTO-76, QAAUTO-75",
    comment: "",
    branchFilter: "",
    team: "",
    allowTrialRuns: true,
    blockDate: "2026-12-21T08:00:00.000Z",
    commentAuthorId: "",
    commentAuthorName: "",
  };
  const covering = blockedTestsForResult(
    [blocked, { ...blocked, id: "22222222-2222-4222-8222-222222222222", fullName: "other", shortName: "other", testcaseId: "QD9", tmsTask: "QAAUTO-1" }],
    {
      fullName: blocked.fullName,
      testcaseId: "QD2",
      shortName: "test_qamelot_debug_fail",
    },
  );
  assert.equal(covering.length, 1);
  assert.deepEqual(quarantineTasksForBlockedTests(covering), ["QAAUTO-76", "QAAUTO-75"]);
  assert.deepEqual(
    blockedTestsForResult([blocked], {
      fullName: "tests/qamelot_debug/test_qamelot_debug.py::test_qamelot_debug_pass",
      testcaseId: "QD1",
      shortName: "test_qamelot_debug_pass",
    }),
    [],
  );
  assert.equal(
    resultIsQuarantined([blocked], {
      fullName: blocked.fullName,
      testcaseId: "QD2",
      shortName: "test_qamelot_debug_fail",
    }),
    true,
  );
  assert.equal(
    resultIsQuarantined([blocked], {
      fullName: "tests/qamelot_debug/test_qamelot_debug.py::test_qamelot_debug_pass",
      testcaseId: "QD1",
      shortName: "test_qamelot_debug_pass",
    }),
    false,
  );
});

test("attachment and quarantine headers include the item count", () => {
  assert.equal(attachmentsSectionTitle(3), "Attachments (3)");
  assert.equal(attachmentsSectionTitle(0), "Attachments (0)");
  assert.equal(quarantineSectionTitle(1), "Qarantine (1)");
  assert.equal(discussionSectionTitle(2), "Discussion (2)");
  assert.equal(discussionSectionTitle(0), "Discussion (0)");
});

test("a quarantine task title is cut at 100 characters and the tooltip keeps the full name", () => {
  const longTitle = `${"A".repeat(100)}BC`;
  assert.equal(truncateQuarantineTaskTitle("Short title"), "Short title");
  assert.equal(truncateQuarantineTaskTitle(longTitle), `${"A".repeat(100)}…`);
  assert.equal(quarantineTaskTooltip("ABC-123", "Full task name"), "ABC-123 Full task name");
  assert.equal(quarantineTaskTooltip("ABC-123", "  "), "ABC-123");
});

test("the result list mode reuses a stored tree or list choice", () => {
  assert.equal(readResultListMode({ getItem: () => "tree" }, "qamelot.results.listMode"), "tree");
  assert.equal(readResultListMode({ getItem: () => "flat" }, "qamelot.results.listMode"), "flat");
  assert.equal(readResultListMode({ getItem: () => null }, "qamelot.results.listMode"), "flat");
  assert.equal(readResultListMode({ getItem: () => "grid" }, "qamelot.results.listMode"), "flat");
});
