import assert from "node:assert/strict";
import test from "node:test";

import { publicDatabaseUrl } from "./database-url.js";

test("пароль в адресе базы не показывается", () => {
  assert.equal(
    publicDatabaseUrl("postgresql://qamelot:secret@postgres:5432/qamelot"),
    "postgresql://qamelot:***@postgres:5432/qamelot",
  );
});
