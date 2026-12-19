import assert from "node:assert/strict";
import test from "node:test";

import type { BlockedTestHistoryItem } from "@qamelot/contracts";

import { historyAuthorActions, historyEventActions, historyNameActions, historyTaskActions } from "./historyActions.ts";

const item: BlockedTestHistoryItem = {
  id: "33333333-3333-4333-8333-333333333333",
  projectId: 1,
  date: "2026-12-19T11:42:17.142Z",
  event: "block",
  authorId: "1361e8cf-b8a2-42a1-b036-c8dcb26db988",
  authorName: "Arthur Pendragon",
  blockedTest: {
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
    blockDate: "2026-12-19T11:42:17.142Z",
    commentAuthorId: "",
    commentAuthorName: "",
  },
};

test("history column clicks keep a single action or offer a menu", () => {
  assert.deepEqual(
    historyEventActions(item, () => undefined).map((action) => action.label),
    ["Filter"],
  );
  assert.deepEqual(
    historyNameActions(1, item, () => undefined, () => undefined).map((action) => action.label),
    ["Open stats", "Filter"],
  );
  assert.equal(
    historyNameActions(1, item, () => undefined, () => undefined, true)[1]?.label,
    "Filter",
  );
  assert.deepEqual(
    historyTaskActions("QA-9", [], () => undefined).map((action) => action.label),
    ["Filter"],
  );
  assert.deepEqual(
    historyAuthorActions(item, () => undefined).map((action) => action.label),
    ["Open profile", "Filter"],
  );
});
