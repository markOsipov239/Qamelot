import { isSearchFilterId } from "@qamelot/contracts";

const savedFilterLink = /\[([^\]]*)\]\((\/(?:admin\/logs|projects\/\d+\/qarantine)\?filter=([^\s)\]"'<>]+))\)/g;
const savedFilterPath = /\/(?:admin\/logs|projects\/\d+\/qarantine)\?filter=([^\s)\]"'<>]+)/g;

export type SavedFilterRef = { id: string; path: string; name: string };

export function savedFilterFromTool(body: unknown): SavedFilterRef | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const record = body as { id?: unknown; path?: unknown; name?: unknown };
  if (typeof record.id !== "string" || typeof record.path !== "string") {
    return null;
  }
  if (!isSearchFilterId(record.id) || !record.path.includes(record.id)) {
    return null;
  }
  const name = typeof record.name === "string" && record.name.trim() ? record.name.trim() : "Filter";
  return { id: record.id, path: record.path, name };
}

export function hasInvalidLogsFilterId(content: string): boolean {
  for (const match of content.matchAll(savedFilterPath)) {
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
  return content.replace(savedFilterLink, `[${saved.name}](${saved.path})`).replace(savedFilterPath, saved.path);
}

export const invalidFilterCorrection =
  "The search filter link is invalid. Call save_search_filter and answer with the id, human-readable name, and path from that result. Do not invent a filter id.";
