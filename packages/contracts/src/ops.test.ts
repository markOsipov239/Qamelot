import assert from "node:assert/strict";
import test from "node:test";

import { databaseQuerySchema, databaseQuerySqlLimit } from "./ops.js";

test("запрос к базе принимает один непустой SQL и режет слишком длинный текст", () => {
  assert.equal(databaseQuerySchema.parse({ sql: "  SELECT 1  " }).sql, "SELECT 1");
  assert.equal(databaseQuerySchema.safeParse({ sql: "   " }).success, false);
  assert.equal(databaseQuerySchema.safeParse({ sql: "x".repeat(databaseQuerySqlLimit + 1) }).success, false);
});
