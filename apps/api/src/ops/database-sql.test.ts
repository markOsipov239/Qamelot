import assert from "node:assert/strict";
import test from "node:test";

import {
  clipDatabaseRows,
  previewTableSql,
  quoteIdent,
  serializeDatabaseCell,
  singleSqlStatement,
} from "./database-sql.js";

test("имя таблицы экранируется как идентификатор Postgres", () => {
  assert.equal(quoteIdent("users"), '"users"');
  assert.equal(quoteIdent('odd"name'), '"odd""name"');
});

test("предпросмотр таблицы берёт последние 100 строк по дате или id", () => {
  assert.equal(
    previewTableSql("users", ["id", "username", "created_at"]),
    'SELECT * FROM "users" ORDER BY "created_at" DESC LIMIT 100',
  );
  assert.equal(
    previewTableSql("projects", ["id", "name"]),
    'SELECT * FROM "projects" ORDER BY "id" DESC LIMIT 100',
  );
  assert.equal(
    previewTableSql("project_members", ["project_id", "user_id"]),
    'SELECT * FROM "project_members" ORDER BY ctid DESC LIMIT 100',
  );
});

test("в запросе остаётся одна команда, точка с запятой внутри строки не режет SQL", () => {
  assert.equal(singleSqlStatement("  SELECT 1;  "), "SELECT 1");
  assert.equal(singleSqlStatement("SELECT ';' AS semi"), "SELECT ';' AS semi");
  assert.equal(singleSqlStatement("SELECT 1; SELECT 2"), null);
  assert.equal(singleSqlStatement("SELECT 1; -- done"), "SELECT 1");
  assert.equal(singleSqlStatement("   "), null);
});

test("ячейка результата приводит дату и двоичные данные к тексту", () => {
  assert.equal(serializeDatabaseCell(null), null);
  assert.equal(serializeDatabaseCell(new Date("2026-12-19T05:00:00.000Z")), "2026-12-19T05:00:00.000Z");
  assert.equal(serializeDatabaseCell(Buffer.from("ab")), "\\x6162");
  assert.deepEqual(clipDatabaseRows([[1], [2], [3]], 2), { rows: [[1], [2]], truncated: true });
});
