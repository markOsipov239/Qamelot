import assert from "node:assert/strict";
import test from "node:test";

import type { BlockedTest, BlockedTestHistoryItem } from "@qamelot/contracts";

import {
  blockedDaysForGroup,
  blockedDaysInPeriod,
  groupRelatedHistoryEvents,
  historyCalendarDays,
  historyCalendarWeeks,
  historyCountLabel,
  historyEventInDayWindow,
} from "./historyGroups.ts";
import { historyHref, historyParamsFromSearch, parseHistoryDays } from "./historySearch.ts";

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

function event(id: string, kind: BlockedTestHistoryItem["event"], date: string): BlockedTestHistoryItem {
  return {
    id,
    projectId: 1,
    date,
    event: kind,
    authorId: "user-1",
    authorName: "Arthur Pendragon",
    blockedTest: sample,
  };
}

test("same-day block and unblock cycles stay in one history group", () => {
  const groups = groupRelatedHistoryEvents([
    event("a", "block", "2026-12-17T08:00:00.000Z"),
    event("b", "unblock", "2026-12-17T09:00:00.000Z"),
    event("c", "block", "2026-12-17T10:00:00.000Z"),
    event("d", "edit", "2026-12-17T11:00:00.000Z"),
    event("e", "unblock", "2026-12-18T10:00:00.000Z"),
    event("f", "block", "2026-12-19T10:00:00.000Z"),
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(
    groups[1]?.events.map((item) => item.id),
    ["a", "b", "c", "d", "e"],
  );
  assert.equal(groups[0]?.endedAt, null);
});

test("blocked days round up and count a same-day cycle as one day", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");
  const groups = groupRelatedHistoryEvents([
    event("a", "block", "2026-12-19T08:00:00.000Z"),
    event("b", "unblock", "2026-12-19T09:00:00.000Z"),
    event("c", "block", "2026-12-19T10:00:00.000Z"),
    event("d", "unblock", "2026-12-19T11:00:00.000Z"),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(blockedDaysInPeriod(groups, 180, now), 1);
  const overnight = groupRelatedHistoryEvents([
    event("e", "block", "2026-12-17T10:00:00.000Z"),
    event("f", "unblock", "2026-12-18T12:00:00.000Z"),
  ]);
  assert.equal(blockedDaysInPeriod(overnight, 180, now), 2);
  assert.equal(blockedDaysForGroup(groups[0]!, 180, now), 1);
  assert.equal(historyCountLabel(1, "event", "events"), "1 event");
  assert.equal(historyCountLabel(3, "day", "days"), "3 days");
});

test("the block calendar marks every local day a group overlaps", () => {
  const now = new Date(2026, 11, 19, 18, 0, 0);
  const groups = groupRelatedHistoryEvents([
    event("a", "block", new Date(2026, 11, 17, 10, 0, 0).toISOString()),
    event("b", "unblock", new Date(2026, 11, 18, 12, 0, 0).toISOString()),
    event("c", "block", new Date(2026, 11, 19, 9, 0, 0).toISOString()),
  ]);
  const calendar = historyCalendarDays(groups, 5, now);
  assert.deepEqual(
    calendar.map((day) => [day.key, day.blocked]),
    [
      ["2026-12-15", false],
      ["2026-12-16", false],
      ["2026-12-17", true],
      ["2026-12-18", true],
      ["2026-12-19", true],
    ],
  );
  const weeks = historyCalendarWeeks(calendar);
  assert.equal(weeks[0]?.length, 7);
  assert.equal(weeks.flat().filter(Boolean).length, 5);
});

test("history day window and address keep the default of 180 days", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");
  assert.equal(historyEventInDayWindow("2026-12-01T12:00:00.000Z", 180, now), true);
  assert.equal(historyEventInDayWindow("2026-01-01T12:00:00.000Z", 180, now), false);
  assert.equal(parseHistoryDays(null), 180);
  assert.equal(historyHref(1, { q: "core", days: 180 }), "/projects/1/qarantine/history?q=core");
  assert.equal(
    historyHref(1, { q: "core", days: 30, eventId: "33333333-3333-4333-8333-333333333333" }),
    "/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333?q=core&days=30",
  );
  assert.deepEqual(historyParamsFromSearch("?q=core&days=30"), { q: "core", days: 30 });
});
