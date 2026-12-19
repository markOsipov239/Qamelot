import assert from "node:assert/strict";
import test from "node:test";

import { readCookie, sessionCookieName } from "./cookies.js";

test("из заголовка читается токен сессии", () => {
  assert.equal(
    readCookie("other=1; qamelot_session=abc%3D; path=/", sessionCookieName),
    "abc=",
  );
  assert.equal(readCookie(undefined, sessionCookieName), null);
});
