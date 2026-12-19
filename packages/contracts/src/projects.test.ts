import assert from "node:assert/strict";
import test from "node:test";

import { parseProjectId } from "./projects.js";

test("project ids are positive integers starting from 1", () => {
  assert.equal(parseProjectId("1"), 1);
  assert.equal(parseProjectId("12"), 12);
  assert.equal(parseProjectId("0"), null);
  assert.equal(parseProjectId("01"), null);
  assert.equal(parseProjectId("1.5"), null);
  assert.equal(parseProjectId("bb1f1c6f-c60a-4b6f-8ba6-f9153f5ef96c"), null);
});
