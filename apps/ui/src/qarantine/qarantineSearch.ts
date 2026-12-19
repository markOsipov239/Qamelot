export function qarantineHref(
  projectId: number,
  params: { q?: string; task?: string; filter?: string | null } = {},
): string {
  const search = new URLSearchParams();
  if (params.filter) {
    search.set("filter", params.filter);
  } else {
    if (params.q?.trim()) {
      search.set("q", params.q.trim());
    }
    if (params.task?.trim()) {
      search.set("task", params.task.trim());
    }
  }
  const query = search.toString();
  return `/projects/${projectId}/qarantine${query ? `?${query}` : ""}`;
}

export function qarantineParamsFromSearch(search: string): { q: string; task: string } {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return {
    q: params.get("q") ?? "",
    task: params.get("task") ?? "",
  };
}
