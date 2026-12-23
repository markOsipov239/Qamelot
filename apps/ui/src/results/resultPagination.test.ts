import assert from "node:assert/strict";
import test from "node:test";
import { flattenResultPages, nextResultOffset } from "./resultPagination.ts";

test("next offset follows the server page and stops at the end", () => {
  assert.equal(nextResultOffset({ results: [1, 2], hasMore: true }, [], 200), 202);
  assert.equal(nextResultOffset({ results: [1], hasMore: false }, [], 202), undefined);
  assert.equal(nextResultOffset({ results: [], hasMore: true }, [], 202), undefined);
});

test("pages retain order and deduplicate results when a running test run changes", () => {
  assert.deepEqual(flattenResultPages([
    { results: [{ id: "a" }, { id: "b" }] },
    { results: [{ id: "b" }, { id: "c" }] },
  ]), [{ id: "a" }, { id: "b" }, { id: "c" }]);
});
