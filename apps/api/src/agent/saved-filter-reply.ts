import { isSearchFilterId } from "@qamelot/contracts";

const logsFilterLink = /\/admin\/logs\?filter=([^\s)\]"'<>]+)/g;

export type SavedFilterRef = { id: string; path: string };

export function savedFilterFromTool(body: unknown): SavedFilterRef | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const record = body as { id?: unknown; path?: unknown };
  if (typeof record.id !== "string" || typeof record.path !== "string") {
    return null;
  }
  if (!isSearchFilterId(record.id) || !record.path.includes(record.id)) {
    return null;
  }
  return { id: record.id, path: record.path };
}

export function hasInvalidLogsFilterId(content: string): boolean {
  for (const match of content.matchAll(logsFilterLink)) {
    if (!isSearchFilterId(match[1] ?? "")) {
      return true;
    }
  }
  return false;
}

export function repairSavedFilterReply(content: string, saved: SavedFilterRef | null): string {
  if (!saved) {
    return content;
  }
  return content.replace(logsFilterLink, saved.path);
}

export const invalidFilterCorrection =
  "The logs filter link is invalid. Call save_search_filter and answer with the id and path from that result. Do not invent a filter id.";
