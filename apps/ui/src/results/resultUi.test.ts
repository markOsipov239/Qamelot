import assert from "node:assert/strict";
import test from "node:test";

import { resultResolutionLabel } from "./resultUi.ts";

test("resolution labels use the visible names", () => {
  assert.equal(resultResolutionLabel("Unreviewed"), "Unreviewed");
  assert.equal(resultResolutionLabel("PassedLocally"), "Passed locally");
  assert.equal(resultResolutionLabel("BrokenTest"), "Broken test");
  assert.equal(resultResolutionLabel("EnvironmentProblem"), "Environment problem");
  assert.equal(resultResolutionLabel("Bug"), "Bug");
});
