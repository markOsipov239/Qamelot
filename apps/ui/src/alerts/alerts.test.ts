import assert from "node:assert/strict";
import test from "node:test";

import { addAlert, removeAlert, type AppAlert } from "./alerts.ts";

const started: AppAlert = { id: "1", title: "New testrun has started", severity: "success" };
const failed: AppAlert = { id: "2", title: "Failed to start new testrun", severity: "error" };

test("start alerts stack in arrival order and close by id", () => {
  const stacked = addAlert(addAlert([], started), failed);
  assert.deepEqual(stacked, [started, failed]);
  assert.deepEqual(removeAlert(stacked, "1"), [failed]);
  assert.deepEqual(removeAlert(stacked, "2"), [started]);
});
