import assert from "node:assert/strict";
import test from "node:test";

import { clipLogBody, formatHttpLogMessage, shouldLogRequest } from "./http-log.js";

test("запрос списка логов сам в лог не попадает", () => {
  assert.equal(shouldLogRequest("/api/v1/logs"), false);
  assert.equal(shouldLogRequest("/api/v1/logs?q=error&limit=100"), false);
  assert.equal(shouldLogRequest("/api/v1/projects"), true);
});

test("в лог запроса попадает обрезанное тело ответа", () => {
  assert.equal(clipLogBody({ status: "ok" }), '{"status":"ok"}');
  assert.equal(clipLogBody("abcdef", 4), "abcd…");
  assert.equal(
    formatHttpLogMessage("GET", "/api/v1/health", 200, { status: "ok" }),
    'GET /api/v1/health 200 {"status":"ok"}',
  );
});
