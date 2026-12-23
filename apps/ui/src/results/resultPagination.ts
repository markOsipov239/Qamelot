export function nextResultOffset(
  page: { results: readonly unknown[]; hasMore: boolean },
  _pages: readonly unknown[],
  offset: number,
): number | undefined {
  return page.hasMore && page.results.length > 0 ? offset + page.results.length : undefined;
}

export function flattenResultPages<T extends { id: string }>(pages: readonly { results: readonly T[] }[]): T[] {
  const seen = new Set<string>();
  return pages.flatMap((page) => page.results.filter((result) => {
    if (seen.has(result.id)) return false;
    seen.add(result.id);
    return true;
  }));
}
