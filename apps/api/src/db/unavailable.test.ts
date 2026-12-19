import assert from "node:assert/strict";
import test from "node:test";

import { isDatabaseUnavailable } from "./unavailable.js";

test("отказ соединения считается недоступной базой", () => {
  const error = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  assert.equal(isDatabaseUnavailable(error), true);
  assert.equal(isDatabaseUnavailable(new Error("Invalid username or password")), false);
  assert.equal(isDatabaseUnavailable(new Error("Query read timeout")), true);
  assert.equal(isDatabaseUnavailable(Object.assign(new Error("getaddrinfo EAI_AGAIN postgres"), { code: "EAI_AGAIN" })), true);
  const wrapped = new Error("Failed query: select 1");
  wrapped.cause = Object.assign(new Error("getaddrinfo EAI_AGAIN postgres"), { code: "EAI_AGAIN" });
  assert.equal(isDatabaseUnavailable(wrapped), true);
});
