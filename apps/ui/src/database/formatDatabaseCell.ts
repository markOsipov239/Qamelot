const cellLimit = 200;

export function formatDatabaseCell(value: unknown): string {
  const text = databaseCellText(value);
  if (text.length <= cellLimit) {
    return text;
  }
  return `${text.slice(0, cellLimit)}…`;
}

export function databaseCellText(value: unknown): string {
  return cellText(value);
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function databaseStatusLabel(connected: boolean): string {
  return connected ? "Connected" : "Disconnected";
}
