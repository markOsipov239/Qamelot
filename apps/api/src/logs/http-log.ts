export const logBodyLimit = 1500;

export function shouldLogRequest(url: string): boolean {
  const path = url.split("?")[0] ?? url;
  return path !== "/api/v1/logs" && path !== "/logs";
}

export function clipLogBody(body: unknown, limit = logBodyLimit): string {
  if (body === undefined) {
    return "";
  }
  const text = typeof body === "string" ? body : safeJson(body);
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= limit) {
    return flat;
  }
  return `${flat.slice(0, limit)}…`;
}

export function formatHttpLogMessage(method: string, url: string, status: number, body: unknown): string {
  const path = url.split("?")[0] ?? url;
  if (path.startsWith("/api/v1/agent/conversations") || path === "/api/v1/agent/chat") {
    return `${method} ${path} ${status}`;
  }
  const clipped = clipLogBody(body);
  return clipped ? `${method} ${url} ${status} ${clipped}` : `${method} ${url} ${status}`;
}

function safeJson(body: unknown): string {
  try {
    return JSON.stringify(body) ?? "";
  } catch {
    return String(body);
  }
}
