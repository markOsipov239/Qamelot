import assert from "node:assert/strict";
import test from "node:test";

import { DatabaseBrowser, DatabaseQueryError, type SqlClient } from "./database-browser.js";

function client(handlers: {
  query: SqlClient["query"];
}): SqlClient {
  return handlers;
}

test("список таблиц возвращает имя, число строк и запрос последних записей", async () => {
  const seen: string[] = [];
  const browser = new DatabaseBrowser(
    client({
      query: async (sql, params) => {
        seen.push(sql.replace(/\s+/g, " ").trim());
        if (sql.includes("pg_class")) {
          return { rowCount: 1, rows: [{ name: "users" }] };
        }
        if (sql.includes("information_schema.columns")) {
          assert.deepEqual(params, ["users"]);
          return { rowCount: 2, rows: [{ column_name: "id" }, { column_name: "created_at" }] };
        }
        if (sql.includes("count(*)")) {
          assert.equal(sql.includes('"users"'), true);
          return { rowCount: 1, rows: [{ rows: 4 }] };
        }
        throw new Error(`unexpected sql: ${sql}`);
      },
    }),
  );

  assert.deepEqual(await browser.listTables(), [
    {
      name: "users",
      rows: 4,
      previewSql: 'SELECT * FROM "users" ORDER BY "created_at" DESC LIMIT 100',
    },
  ]);
  assert.equal(seen.length, 3);
});

test("результат запроса сохраняет порядок колонок и режет длинную выдачу", async () => {
  const browser = new DatabaseBrowser(
    client({
      query: async (sql) => {
        assert.equal(sql, "SELECT id, name FROM projects");
        return {
          command: "SELECT",
          rowCount: 2,
          fields: [{ name: "id" }, { name: "name" }],
          rows: [
            { id: 1, name: "Lab" },
            { id: 2, name: "Core" },
          ],
        };
      },
    }),
  );

  assert.deepEqual(await browser.runQuery("SELECT id, name FROM projects;"), {
    command: "SELECT",
    columns: ["id", "name"],
    rows: [
      [1, "Lab"],
      [2, "Core"],
    ],
    rowCount: 2,
    truncated: false,
  });
});

test("две команды в одном запросе не выполняются", async () => {
  const browser = new DatabaseBrowser(
    client({
      query: async () => {
        throw new Error("query should not run");
      },
    }),
  );
  await assert.rejects(() => browser.runQuery("SELECT 1; SELECT 2"), DatabaseQueryError);
});
