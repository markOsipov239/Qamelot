import type { DatabaseQueryResult, DatabaseTable } from "@qamelot/contracts";

import {
  clipDatabaseRows,
  previewTableSql,
  quoteIdent,
  serializeDatabaseCell,
  singleSqlStatement,
} from "./database-sql.js";

export type SqlQueryResult = {
  command?: string;
  rowCount: number | null;
  rows: Record<string, unknown>[];
  fields?: { name: string }[];
};

export type SqlClient = {
  query: (sql: string, params?: unknown[]) => Promise<SqlQueryResult>;
};

export class DatabaseQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseQueryError";
  }
}

export class DatabaseBrowser {
  constructor(private readonly sql: SqlClient) {}

  async listTables(): Promise<DatabaseTable[]> {
    const listed = await this.sql.query(`
      SELECT c.relname AS name
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
      ORDER BY c.relname
    `);
    const tables: DatabaseTable[] = [];
    for (const row of listed.rows) {
      const name = String(row.name ?? "");
      if (!name) {
        continue;
      }
      const columns = await this.sql.query(
        `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
         ORDER BY ordinal_position`,
        [name],
      );
      const counted = await this.sql.query(`SELECT count(*)::int AS rows FROM ${quoteIdent(name)}`);
      tables.push({
        name,
        rows: Number(counted.rows[0]?.rows ?? 0),
        previewSql: previewTableSql(
          name,
          columns.rows.map((column) => String(column.column_name ?? "")),
        ),
      });
    }
    return tables;
  }

  async runQuery(sql: string): Promise<DatabaseQueryResult> {
    const statement = singleSqlStatement(sql);
    if (!statement) {
      throw new DatabaseQueryError("Enter a single SQL statement");
    }
    const result = await this.sql.query(statement);
    const columns =
      result.fields && result.fields.length > 0
        ? result.fields.map((field) => field.name)
        : Object.keys(result.rows[0] ?? {});
    const mapped = result.rows.map((row) => columns.map((column) => serializeDatabaseCell(row[column])));
    const clipped = clipDatabaseRows(mapped);
    return {
      command: result.command ?? "",
      columns,
      rows: clipped.rows,
      rowCount: result.rowCount ?? mapped.length,
      truncated: clipped.truncated,
    };
  }
}
