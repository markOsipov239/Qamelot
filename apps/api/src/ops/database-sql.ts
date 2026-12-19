import { databaseQueryRowLimit } from "@qamelot/contracts";

export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export function previewTableSql(table: string, columns: string[]): string {
  const order = columns.includes("created_at")
    ? `${quoteIdent("created_at")} DESC`
    : columns.includes("updated_at")
      ? `${quoteIdent("updated_at")} DESC`
      : columns.includes("id")
        ? `${quoteIdent("id")} DESC`
        : "ctid DESC";
  return `SELECT * FROM ${quoteIdent(table)} ORDER BY ${order} LIMIT 100`;
}

export function singleSqlStatement(sql: string): string | null {
  const text = sql.trim();
  if (!text) {
    return null;
  }
  let index = 0;
  let statementEnd = text.length;
  while (index < text.length) {
    const next = skipSqlNoise(text, index);
    if (next !== index) {
      index = next;
      continue;
    }
    if (text[index] === ";") {
      statementEnd = index;
      return trailingSqlNoise(text, index + 1) ? text.slice(0, statementEnd).trim() || null : null;
    }
    index += 1;
  }
  return text.slice(0, statementEnd).trim() || null;
}

export function serializeDatabaseCell(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(value)) {
    return `\\x${value.toString("hex")}`;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
}

export function clipDatabaseRows(rows: unknown[][], limit = databaseQueryRowLimit): {
  rows: unknown[][];
  truncated: boolean;
} {
  if (rows.length <= limit) {
    return { rows, truncated: false };
  }
  return { rows: rows.slice(0, limit), truncated: true };
}

function trailingSqlNoise(text: string, index: number): boolean {
  let cursor = index;
  while (cursor < text.length) {
    if (/\s/.test(text[cursor] ?? "")) {
      cursor += 1;
      continue;
    }
    const next = skipSqlNoise(text, cursor);
    if (next === cursor) {
      return false;
    }
    cursor = next;
  }
  return true;
}

function skipSqlNoise(text: string, index: number): number {
  const char = text[index];
  const next = text[index + 1];
  if (char === "-" && next === "-") {
    const line = text.indexOf("\n", index + 2);
    return line === -1 ? text.length : line + 1;
  }
  if (char === "/" && next === "*") {
    const end = text.indexOf("*/", index + 2);
    return end === -1 ? text.length : end + 2;
  }
  if (char === "'") {
    return skipQuoted(text, index, "'");
  }
  if (char === '"') {
    return skipQuoted(text, index, '"');
  }
  if (char === "$") {
    return skipDollarQuote(text, index);
  }
  return index;
}

function skipQuoted(text: string, index: number, quote: string): number {
  let cursor = index + 1;
  while (cursor < text.length) {
    if (text[cursor] === quote) {
      if (text[cursor + 1] === quote) {
        cursor += 2;
        continue;
      }
      return cursor + 1;
    }
    cursor += 1;
  }
  return text.length;
}

function skipDollarQuote(text: string, index: number): number {
  const match = /^\$[A-Za-z0-9_]*\$/.exec(text.slice(index));
  if (!match) {
    return index;
  }
  const tag = match[0];
  const end = text.indexOf(tag, index + tag.length);
  return end === -1 ? text.length : end + tag.length;
}
