export const defaultHistoryDays = 180;

export function parseHistoryDays(value: string | null | undefined): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return defaultHistoryDays;
  }
  return parsed;
}

export function historyHref(
  projectId: number,
  params: { q?: string; days?: number; eventId?: string } = {},
): string {
  const search = new URLSearchParams();
  if (params.q?.trim()) {
    search.set("q", params.q.trim());
  }
  if (params.days && params.days !== defaultHistoryDays) {
    search.set("days", String(params.days));
  }
  const query = search.toString();
  const path = params.eventId
    ? `/projects/${projectId}/qarantine/history/${params.eventId}`
    : `/projects/${projectId}/qarantine/history`;
  return `${path}${query ? `?${query}` : ""}`;
}

export function historyParamsFromSearch(search: string): { q: string; days: number } {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return {
    q: params.get("q") ?? "",
    days: parseHistoryDays(params.get("days")),
  };
}
