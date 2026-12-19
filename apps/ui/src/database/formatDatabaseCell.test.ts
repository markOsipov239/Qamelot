import assert from "node:assert/strict";
import test from "node:test";

import { databaseStatusLabel, formatDatabaseCell } from "./formatDatabaseCell.ts";

test("ячейка результата показывает NULL, текст и JSON", () => {
  assert.equal(formatDatabaseCell(null), "NULL");
  assert.equal(formatDatabaseCell("users"), "users");
  assert.equal(formatDatabaseCell(4), "4");
  assert.equal(formatDatabaseCell({ q: "disk" }), '{"q":"disk"}');
  assert.equal(formatDatabaseCell("x".repeat(201)).endsWith("…"), true);
  assert.equal(formatDatabaseCell("x".repeat(201)).length, 201);
});

test("статус соединения читается как Connected или Disconnected", () => {
  assert.equal(databaseStatusLabel(true), "Connected");
  assert.equal(databaseStatusLabel(false), "Disconnected");
});
