import assert from "node:assert/strict";
import test from "node:test";
import type { TestrunTimeline } from "@qamelot/contracts";
import { defaultResultQuery, readResultLocation, resultLink, resultSearch } from "./resultLocation.ts";
import { durationPlates, timelineItems, timelineRange } from "./timelineData.ts";

const id = "11111111-1111-4111-8111-111111111111";
const attempt = {
  resultId: id, fullName: "suite::test", testcaseId: "T1", status: "FAILURE", attempt: 1,
  startedAt: "2026-01-01T00:00:00Z", endedAt: "2026-01-01T00:00:01Z", durationMs: 1000,
};
const timeline: TestrunTimeline = {
  startedAt: null, endedAt: null,
  threads: [
    { runner: "a", thread: "0", startedAt: null, endedAt: null, attempts: [attempt, { ...attempt, attempt: 2, durationMs: 2000, status: "SUCCESS" }] },
    { runner: "b", thread: "0", startedAt: null, endedAt: null, attempts: [{ ...attempt, resultId: "other", fullName: "another" }] },
  ],
};

test("duration plates sort retries and distinguish same thread on different runners", () => {
  const items = timelineItems(timeline, defaultResultQuery);
  const plates = durationPlates(items, "thread");
  assert.equal(plates.length, 2);
  assert.equal(plates[0]?.items[0]?.attempt, 2);
  assert.equal(durationPlates(items, "none")[0]?.items.length, 3);
  assert.equal(durationPlates(items, "runner").length, 2);
});

test("filters apply to attempts and preserve timeline range", () => {
  const items = timelineItems(timeline, { ...defaultResultQuery, runner: "a", statuses: ["SUCCESS"], search: "T1" });
  assert.equal(items.length, 1);
  assert.equal(items[0]?.attempt, 2);
  assert.equal(timelineRange(timeline).end - timelineRange(timeline).start, 1000);
});

test("shared links restore the exact result, retry and filters", () => {
  const state = { ...readResultLocation(""), filters: { ...defaultResultQuery, search: "suite ", statuses: ["FAILURE" as const] }, timelineGroup: "thread" as const, durationGroup: "runner" as const };
  const link = resultLink(3, "42", state, id, 2);
  const restored = readResultLocation(link.slice(link.indexOf("?")));
  assert.equal(restored.result, id);
  assert.equal(restored.retry, 2);
  assert.equal(restored.filters.search, "suite ");
  assert.deepEqual(restored.filters.statuses, ["FAILURE"]);
  assert.equal(restored.durationGroup, "runner");
  assert.equal(resultSearch(readResultLocation("?filters=bad&result=no&retry=-1")), "");
});
