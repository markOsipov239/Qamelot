import assert from "node:assert/strict";
import test from "node:test";
import { redactSecrets } from "./redaction.js";

test("common credentials are masked before model requests", () => {
  const result = redactSecrets('Authorization: Bearer abc.def\n{"password":"secret","api_key":"key123"}\nACCESS_TOKEN=hello');
  for (const value of ["abc.def", "secret", "key123", "hello"]) assert.ok(!result.includes(value));
  assert.match(result, /REDACTED/);
});
