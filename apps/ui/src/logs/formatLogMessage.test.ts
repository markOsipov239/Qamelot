import assert from "node:assert/strict";
import test from "node:test";

import { formatLogMessage } from "./formatLogMessage.ts";

test("тело ответа в логе показывается с отступами JSON", () => {
  assert.equal(
    formatLogMessage('GET /api/v1/health 200 {"status":"ok"}'),
    'GET /api/v1/health 200 {\n  "status": "ok"\n}',
  );
  assert.equal(formatLogMessage("API listening on 3000"), "API listening on 3000");
});

test("обрезанный JSON в логе тоже получает отступы", () => {
  assert.equal(
    formatLogMessage('GET /api/v1/auth/me 200 {"username":"admin","access":{"globalAdmin":true…'),
    'GET /api/v1/auth/me 200 {\n  "username": "admin",\n  "access": {\n    "globalAdmin": true…',
  );
});
