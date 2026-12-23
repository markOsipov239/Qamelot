import assert from "node:assert/strict";
import test from "node:test";
import { meanTestSuccessRate } from "../src/results/statsSummary.ts";

test("averages individual test rates with equal weight", () => {
  assert.equal(meanTestSuccessRate([{ successRate: 1 }, { successRate: 0.5 }, { successRate: 0 }]), 0.5);
  assert.equal(meanTestSuccessRate([]), 0);
});
