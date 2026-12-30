import assert from "node:assert/strict";
import { test } from "node:test";

import { splitIndexPage, type IndexPosition } from "./index-pagination.js";

function positions(...sections: (string | null)[]): IndexPosition[] {
  return sections.map((sectionId, index) => ({ id: String(index), sectionId }));
}

test("stops before a small section that would cross the page limit", () => {
  const page = splitIndexPage(positions("a", "a", "b", "b", "b", "c"), 4);
  assert.deepEqual(page.selected.map((item) => item.id), ["0", "1"]);
  assert.equal(page.next?.id, "2");
  assert.equal(page.partial, false);
});

test("splits a section larger than the limit and resumes it", () => {
  const first = splitIndexPage(positions("a", "a", "a", "a", "a", "b"), 3);
  assert.deepEqual(first.selected.map((item) => item.id), ["0", "1", "2"]);
  assert.equal(first.next?.id, "3");
  assert.equal(first.partial, true);
  const second = splitIndexPage(positions("a", "a", "b"), 3);
  assert.deepEqual(second.selected.map((item) => item.id), ["0", "1", "2"]);
  assert.equal(second.next, null);
});

test("returns the final partial section without a phantom next page", () => {
  const page = splitIndexPage(positions(null, null), 3);
  assert.equal(page.selected.length, 2);
  assert.equal(page.next, null);
  assert.equal(page.partial, false);
});
