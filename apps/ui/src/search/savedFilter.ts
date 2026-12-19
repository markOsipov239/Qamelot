import { isSearchFilterId } from "@qamelot/contracts";

export function filterParamFromSearch(search: string): string | null {
  const id = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("filter");
  const value = id?.trim() ?? "";
  return value.length > 0 ? value : null;
}

export function filterIdFromSearch(search: string): string | null {
  const id = filterParamFromSearch(search);
  return id && isSearchFilterId(id) ? id : null;
}

export function searchWithFilter(path: string, filterId: string | null): string {
  if (!filterId) {
    return path;
  }
  return `${path}?filter=${filterId}`;
}

export function looksLikeFilterId(value: string): boolean {
  return isSearchFilterId(value);
}
