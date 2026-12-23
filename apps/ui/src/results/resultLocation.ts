import { testResultListQuerySchema, type TestResultListQuery } from "@qamelot/contracts";

export type TimelineGroup = "runner" | "thread";
export type DurationGroup = "none" | "runner" | "thread";
export const defaultResultQuery: TestResultListQuery = { statuses: [], resolutions: [], skip: 0, limit: 200 };

export function readResultLocation(search: string) {
  const params = new URLSearchParams(search);
  let filters = defaultResultQuery;
  try {
    const raw = JSON.parse(params.get("filters") ?? "{}");
    const searchText = typeof raw?.search === "string" ? raw.search.slice(0, 500) : undefined;
    const parsed = testResultListQuerySchema.safeParse({ ...raw, search: searchText?.trim() || undefined });
    if (parsed.success) filters = { ...parsed.data, search: searchText, skip: 0, limit: 200 };
  } catch { /* Invalid shared links use the default filters. */ }
  const result = params.get("result");
  const retryText = params.get("retry") ?? "";
  const retry = /^\d{1,6}$/.test(retryText) && Number(retryText) > 0 ? Number(retryText) : undefined;
  return {
    filters,
    result: result && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result) ? result : null,
    retry,
    timelineGroup: (params.get("timelineGroup") === "thread" ? "thread" : "runner") as TimelineGroup,
    durationGroup: (["runner", "thread"].includes(params.get("durationGroup") ?? "") ? params.get("durationGroup") : "none") as DurationGroup,
  };
}

export function resultSearch(state: ReturnType<typeof readResultLocation>): string {
  const params = new URLSearchParams();
  const { skip: _skip, limit: _limit, ...filters } = state.filters;
  if (Object.values(filters).some((value) => Array.isArray(value) ? value.length > 0 : Boolean(value))) {
    params.set("filters", JSON.stringify(filters));
  }
  if (state.result) params.set("result", state.result);
  if (state.result && state.retry) params.set("retry", String(state.retry));
  if (state.timelineGroup !== "runner") params.set("timelineGroup", state.timelineGroup);
  if (state.durationGroup !== "none") params.set("durationGroup", state.durationGroup);
  const query = params.toString();
  return query ? "?" + query : "";
}

export function replaceResultSearch(state: ReturnType<typeof readResultLocation>) {
  const url = window.location.pathname + resultSearch(state);
  if (url !== window.location.pathname + window.location.search) {
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
}

export function resultLink(projectId: number, runId: string, state: ReturnType<typeof readResultLocation>, result: string, retry: number) {
  return `/projects/${projectId}/runs/${runId}` + resultSearch({ ...state, result, retry });
}
