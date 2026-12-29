import type { TestcaseIndexItem, TestcaseSection } from "@qamelot/contracts";

type Branch = { sections: TestcaseSection[]; cases: TestcaseIndexItem[]; count: number; loaded: number };
type TreeRow =
  | { kind: "root"; id: "__root__"; name: "All cases"; depth: number; count: number; loaded: number; expanded: boolean }
  | { kind: "case"; item: TestcaseIndexItem; depth: number }
  | { kind: "section"; item: TestcaseSection; depth: number; count: number; loaded: number; expanded: boolean };

export function sectionPath(sections: Map<string, TestcaseSection>, id: string | null) {
  const path: TestcaseSection[] = [];
  let section = id ? sections.get(id) : undefined;
  while (section && path.length < sections.size) {
    path.push(section);
    section = section.parentId ? sections.get(section.parentId) : undefined;
  }
  return path.reverse();
}

export function sectionChoices(sections: Map<string, TestcaseSection>, exclude?: string) {
  return [...sections.values()].flatMap((item) => {
    const path = sectionPath(sections, item.id);
    return path.some((entry) => entry.id === exclude) ? [] : [{ id: item.id, name: path.map((entry) => entry.name).join(" / ") }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export function buildCaseTree(
  sections: Map<string, TestcaseSection>,
  cases: TestcaseIndexItem[],
  directCounts: Record<string, number>,
  search: string,
  collapsed: Set<string>,
) {
  const branches = new Map<string | null, Branch>();
  const branch = (id: string | null) => {
    if (!branches.has(id)) branches.set(id, { sections: [], cases: [], count: directCounts[id ?? "__root__"] ?? 0, loaded: 0 });
    return branches.get(id)!;
  };
  const filter = search.trim().toLowerCase();
  const matches = new Set<string>();
  for (const section of sections.values()) {
    branch(section.parentId).sections.push(section);
    if (filter && section.name.toLowerCase().includes(filter)) matches.add(section.id);
  }
  const root = branch(null);
  const rootRow: Extract<TreeRow, { kind: "root" }> = {
    kind: "root", id: "__root__", name: "All cases", depth: 0, count: 0, loaded: 0,
    expanded: Boolean(filter) || !collapsed.has("__root__"),
  };
  const rows: TreeRow[] = [rootRow];
  const visit = (parent: string | null, depth: number, visible: boolean, match: boolean) => {
    const node = branch(parent);
    for (const section of node.sections) {
      const expanded = Boolean(filter) || !collapsed.has(section.id);
      const index = rows.length;
      const row: TreeRow = { kind: "section", item: section, depth: depth + 1, count: 0, loaded: 0, expanded };
      if (visible) rows.push(row);
      const matched = match || matches.has(section.id);
      visit(section.id, depth + 1, visible && expanded, matched);
      row.count = branch(section.id).count;
      row.loaded = branch(section.id).loaded;
      node.count += row.count;
      node.loaded += row.loaded;
      if (filter && !matched && row.count === 0 && index === rows.length - 1) rows.pop();
    }
    for (const item of node.cases) {
      node.loaded++;
      if (visible) rows.push({ kind: "case", item, depth: depth + 1 });
    }
  };
  for (const item of cases) branch(item.sectionId).cases.push(item);
  visit(null, 0, rootRow.expanded, !filter);
  rootRow.count = root.count;
  rootRow.loaded = root.loaded;
  return { rows, count: root.count };
}
