import assert from "node:assert/strict";
import test from "node:test";
import { dayText, lastThirtyDays, monthDays, parseDay, periodBounds, validPeriod } from "../src/stats/statsPeriod.ts";

test("default period includes today and the previous 29 calendar days", () => {
  assert.deepEqual(lastThirtyDays(new Date(2026, 0, 10, 12)), { from: "2025-12-12", to: "2026-01-10" });
});

test("validates calendar dates and inclusive ranges", () => {
  assert.equal(parseDay("2026-02-29"), null);
  assert.equal(dayText(parseDay("2028-02-29")!), "2028-02-29");
  assert.equal(validPeriod({ from: "2026-03-02", to: "2026-03-01" }), false);
  assert.equal(validPeriod({ from: "2026-03-01", to: "2026-03-01" }), true);
});

test("uses local midnight and an exclusive next-day boundary", () => {
  const bounds = periodBounds({ from: "2026-03-07", to: "2026-03-08" });
  assert.equal(bounds.from, new Date(2026, 2, 7, 0).toISOString());
  assert.equal(bounds.to, new Date(2026, 2, 9, 0).toISOString());
});

test("calendar aligns Monday first and includes leap day", () => {
  const days = monthDays(new Date(2028, 1, 10));
  assert.equal(days.indexOf("2028-02-01"), 1);
  assert.ok(days.includes("2028-02-29"));
  assert.equal(days.length % 7, 0);
});
