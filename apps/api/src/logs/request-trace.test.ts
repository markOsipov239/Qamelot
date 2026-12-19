import assert from "node:assert/strict";
import test from "node:test";

import { currentTraceId, newTraceId, runWithTrace, traceIdLength } from "./request-trace.js";

test("внутри запроса текущий trace-id совпадает с выданным", () => {
  const traceId = newTraceId();
  const seen = runWithTrace(traceId, () => currentTraceId());
  assert.equal(seen, traceId);
  assert.notEqual(currentTraceId(), traceId);
});

test("новый trace-id состоит из 16 шестнадцатеричных символов", () => {
  const traceId = newTraceId();
  assert.equal(traceId.length, traceIdLength);
  assert.match(traceId, /^[0-9a-f]{16}$/);
});
