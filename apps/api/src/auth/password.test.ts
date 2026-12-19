import assert from "node:assert/strict";
import test from "node:test";

import { hashPassword, verifyPassword } from "./password.js";

test("хеш пароля подходит только к исходному паролю", async () => {
  const stored = await hashPassword("admin");
  assert.equal(await verifyPassword("admin", stored), true);
  assert.equal(await verifyPassword("other", stored), false);
  assert.equal(await verifyPassword("admin", "plain-text"), false);
});
