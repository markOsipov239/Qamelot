import assert from "node:assert/strict";
import test from "node:test";

import type { BlockedTest, ProjectIntegrationRecord } from "@qamelot/contracts";

import {
  blockedTestCaseUrl,
  blockedTestIssueUrl,
  blockedTestStatsHref,
  daysSinceBlock,
  pageBlockedTests,
  authorProfileHref,
  taskStatusColors,
  taskStatusLabel,
} from "./qarantineView.ts";

const sample: BlockedTest = {
  id: "11111111-1111-4111-8111-111111111111",
  projectId: 1,
  fullName: "LoginTest.shouldOpen",
  shortName: "shouldOpen",
  testcaseId: "C12",
  tmsTask: "QA-9",
  comment: "",
  branchFilter: "",
  team: "",
  allowTrialRuns: false,
  blockDate: "2026-12-17T10:00:00.000Z",
  commentAuthorId: "",
  commentAuthorName: "",
};

test("the blocked test table pages rows and can show every row", () => {
  const tests = [sample, { ...sample, id: "22222222-2222-4222-8222-222222222222" }];
  assert.equal(pageBlockedTests(tests, 0, 1).length, 1);
  assert.equal(pageBlockedTests(tests, 0, -1).length, 2);
});

test("an author name opens that user page", () => {
  assert.equal(authorProfileHref("user-1"), "/users/user-1");
  assert.equal(authorProfileHref("user-2"), "/users/user-2");
  assert.equal(authorProfileHref(""), null);
});

test("block age is counted in whole days", () => {
  assert.equal(daysSinceBlock(sample.blockDate, new Date("2026-12-19T10:00:00.000Z")), 2);
});

test("task and testcase links use the project integration templates", () => {
  const integrations: ProjectIntegrationRecord[] = [
    {
      projectId: 1,
      integrationId: "33333333-3333-4333-8333-333333333333",
      name: "Jira",
      system: "jira",
      category: "tracker",
      config: { projectKey: "QA" },
      globalConfig: { baseUrl: "https://jira.example" },
      templates: { issue: "{baseUrl}/browse/{issueKey}" },
    },
    {
      projectId: 1,
      integrationId: "44444444-4444-4444-8444-444444444444",
      name: "Qamelot TMS",
      system: "qamelot",
      category: "tms",
      config: {},
      globalConfig: {},
      templates: { case: "/projects/{projectId}/cases/{caseId}" },
    },
  ];
  assert.equal(blockedTestIssueUrl(integrations, "QA-9"), "https://jira.example/browse/QA-9");
  assert.equal(blockedTestIssueUrl(integrations, "https://jira.example/browse/QA-9"), "https://jira.example/browse/QA-9");
  assert.equal(blockedTestCaseUrl(integrations, "C12"), "/projects/1/cases/C12");
  assert.equal(blockedTestStatsHref(1, "C12"), "/projects/1/stats/C12");
  assert.equal(blockedTestStatsHref(1, "C 12"), "/projects/1/stats/C%2012");
  assert.equal(blockedTestStatsHref(1, "  "), null);
  assert.equal(taskStatusLabel(undefined), "UNKNOWN");
});

test("task status chips use the original Jira color tokens", () => {
  assert.deepEqual(taskStatusColors({ task: "QA-1", title: null, statusName: "New", statusColor: "default" }), {
    bg: "#42526e",
    fg: "#ffffff",
  });
  assert.deepEqual(taskStatusColors({ task: "QA-2", title: null, statusName: "In Progress", statusColor: "inprogress" }), {
    bg: "#0052cc",
    fg: "#ffffff",
  });
  assert.deepEqual(taskStatusColors({ task: "QA-3", title: null, statusName: "Done", statusColor: "success" }), {
    bg: "#00875a",
    fg: "#ffffff",
  });
  assert.deepEqual(taskStatusColors({ task: "QA-4", title: null, statusName: "Done", statusColor: "green" }), {
    bg: "#00875a",
    fg: "#ffffff",
  });
  assert.deepEqual(taskStatusColors(undefined), { bg: "#5e6c84", fg: "#ffffff" });
});
