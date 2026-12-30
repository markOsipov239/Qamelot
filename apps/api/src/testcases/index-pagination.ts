export type IndexPosition = { id: string; sectionId: string | null };

/** A page is a prefix of the tree. Prefer a section boundary; split only a section larger than the limit. */
export function splitIndexPage<T extends IndexPosition>(fetched: T[], limit: number) {
  let length = Math.min(limit, fetched.length);
  if (fetched.length > limit && fetched[limit]!.sectionId === fetched[limit - 1]!.sectionId) {
    const lastSection = fetched[limit - 1]!.sectionId;
    const sectionStart = fetched.slice(0, limit).findIndex((item) => item.sectionId === lastSection);
    if (sectionStart > 0) length = sectionStart;
  }
  const selected = fetched.slice(0, length);
  const next = fetched[length] ?? null;
  const partial = next !== null && selected.at(-1)?.sectionId === next.sectionId;
  return { selected, next, partial };
}
