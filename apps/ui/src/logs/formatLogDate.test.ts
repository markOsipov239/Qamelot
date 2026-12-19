import assert from "node:assert/strict";
import test from "node:test";

import { formatLogDate } from "./formatLogDate.ts";

test("дата лога показывается как день.месяц.год и время", () => {
  const local = new Date(2026, 11, 30, 12, 24, 21);
  assert.equal(formatLogDate(local.toISOString()), "30.12.2026 12:24:21");
  assert.equal(formatLogDate("not-a-date"), "not-a-date");
});
