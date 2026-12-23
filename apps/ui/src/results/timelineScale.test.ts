import assert from "node:assert/strict";
import test from "node:test";
import { clockTime, relativeTime, timelineTicks } from "./timelineScale.ts";

test("scale always includes both boundaries and adapts to available width", () => {
  const narrow = timelineTicks(1000, 61000, 200);
  const wide = timelineTicks(1000, 61000, 1000);
  assert.deepEqual(narrow, [1000, 61000]);
  assert.equal(wide[0], 1000);
  assert.equal(wide.at(-1), 61000);
  assert.ok(wide.length > narrow.length && wide.length <= 9);
  for (let i = 1; i < wide.length; i++) {
    assert.ok((wide[i]! - wide[i - 1]!) / 60000 * 1000 >= 145);
  }
});

test("short scales avoid duplicate sub-millisecond ticks", () => {
  assert.deepEqual(timelineTicks(1000, 1001, 1000), [1000, 1001]);
  assert.equal(relativeTime(1250), "1.25s");
  assert.equal(relativeTime(-10), "−0.01s");
  assert.equal(clockTime(NaN, false, false), "—");
});

test("relative time uses hours, minutes and precise seconds", () => {
  assert.equal(relativeTime(186_000), "3m 6s");
  assert.equal(relativeTime(3_723_450), "1h 2m 3.45s");
  assert.equal(relativeTime(-60_000), "−1m 0s");
  assert.equal(relativeTime(0), "0s");
  assert.equal(relativeTime(Infinity), "—");
});
