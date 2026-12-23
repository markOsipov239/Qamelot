import type { TestStatsQuery, TestStatsRow } from "@qamelot/contracts";

type UnindexedRow = Omit<TestStatsRow, "index">;

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function indexAndSortStatsRows(rows: readonly UnindexedRow[], query: Pick<TestStatsQuery, "sort" | "direction">): TestStatsRow[] {
  const indexed = [...rows].sort((a, b) => compareText(a.fullName, b.fullName))
    .map((row, i) => ({ ...row, index: i + 1 }));
  const direction = query.direction === "asc" ? 1 : -1;
  return indexed.sort((a, b) => {
    let comparison: number;
    switch (query.sort) {
      case "index": comparison = a.index - b.index; break;
      case "test": comparison = compareText(a.shortName, b.shortName); break;
      case "avgTries": comparison = a.avgAttempts - b.avgAttempts; break;
      case "avgDuration": comparison = a.avgDurationMs - b.avgDurationMs; break;
      case "successRate": comparison = a.successRate - b.successRate || a.successRuns - b.successRuns; break;
      case "lastRun":
      case "lastSuccess": {
        const left = query.sort === "lastRun" ? a.lastRunAt : a.lastSuccessAt;
        const right = query.sort === "lastRun" ? b.lastRunAt : b.lastSuccessAt;
        if (left == null && right != null) return 1;
        if (right == null && left != null) return -1;
        comparison = compareText(left ?? "", right ?? "");
        break;
      }
    }
    return direction * comparison || a.index - b.index;
  });
}
