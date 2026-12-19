import assert from "node:assert/strict";
import test from "node:test";

import {
  addBranchToken,
  formatBranchFilter,
  moveBranchToken,
  parseBranchFilter,
  removeBranchToken,
  takeBranchInput,
} from "./branchFilter.ts";

test("branch filter splits names and patterns and keeps their order", () => {
  assert.deepEqual(parseBranchFilter("main\n+:feature-*\n-:release-*"), ["main", "+:feature-*", "-:release-*"]);
  assert.deepEqual(parseBranchFilter("main, develop"), ["main", "develop"]);
  assert.deepEqual(parseBranchFilter("main develop"), ["main", "develop"]);
  assert.equal(formatBranchFilter(["main", "+:feature-*"]), "main\n+:feature-*");
});

test("comma, space, or newline turns typed text into a chip and drops the delimiter", () => {
  assert.deepEqual(takeBranchInput(["main"], "develop,"), { tokens: ["main", "develop"], rest: "" });
  assert.deepEqual(takeBranchInput(["main"], "develop "), { tokens: ["main", "develop"], rest: "" });
  assert.deepEqual(takeBranchInput(["main"], "develop\n"), { tokens: ["main", "develop"], rest: "" });
  assert.deepEqual(takeBranchInput(["main"], "develop,feat"), { tokens: ["main", "develop"], rest: "feat" });
  assert.deepEqual(takeBranchInput(["main"], "feat"), { tokens: ["main"], rest: "feat" });
});

test("a branch chip can be removed, added, or moved", () => {
  assert.deepEqual(removeBranchToken(["main", "develop", "+:feature-*"], 1), ["main", "+:feature-*"]);
  assert.deepEqual(addBranchToken(["main"], " develop "), ["main", "develop"]);
  assert.deepEqual(addBranchToken(["main"], "main"), ["main"]);
  assert.deepEqual(moveBranchToken(["main", "develop", "+:feature-*"], 0, 2), ["develop", "+:feature-*", "main"]);
});
