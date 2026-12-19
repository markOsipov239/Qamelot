import assert from "node:assert/strict";
import test from "node:test";

import { filterLogLines, formatLogLine, parseLogLine } from "./log-file.js";

const trace = "a1b2c3d4e5f60718";
const uuidTrace = "11111111-1111-4111-8111-111111111111";

test("фильтр логов ищет по любому полю и оставляет хвост списка", () => {
  const lines = [
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:00Z"), "info", "started", trace), 0),
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:01Z"), "error", "disk full", trace), 1),
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:02Z"), "warn", "slow query", trace), 2),
  ].filter((line) => line !== null);
  assert.deepEqual(
    filterLogLines(lines, "ERROR", 10).map((line) => line.message),
    ["disk full"],
  );
  assert.deepEqual(
    filterLogLines(lines, "", 2).map((line) => line.line),
    [2, 3],
  );
  assert.equal(filterLogLines(lines, "disk", 10)[0]?.message, "disk full");
  assert.equal(filterLogLines(lines, "warn", 10)[0]?.level, "warn");
  assert.equal(filterLogLines(lines, trace, 10).length, 3);
});

test("старая строка без trace-id читается, новая сохраняет trace-id", () => {
  assert.deepEqual(parseLogLine("2026-01-01T00:00:00.000Z INFO started", 0), {
    line: 1,
    level: "info",
    traceId: "",
    at: "2026-01-01T00:00:00.000Z",
    message: "started",
  });
  assert.equal(
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:00Z"), "info", "started", trace), 0)?.traceId,
    trace,
  );
  assert.equal(
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:00Z"), "info", "started", uuidTrace), 0)?.traceId,
    uuidTrace,
  );
});

test("фильтр уровня оставляет только выбранные уровни", () => {
  const lines = [
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:00Z"), "info", "started", trace), 0),
    parseLogLine(formatLogLine(new Date("2026-01-01T00:00:01Z"), "error", "disk full", trace), 1),
  ].filter((line) => line !== null);
  assert.deepEqual(
    filterLogLines(lines, "", 10, ["error"]).map((line) => line.level),
    ["error"],
  );
});
