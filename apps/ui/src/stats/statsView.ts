import type { TestStatsRow } from "@qamelot/contracts";

export const statsSortFields = [
  "index",
  "test",
  "avgTries",
  "avgDuration",
  "successRate",
  "lastRun",
  "lastSuccess",
] as const;

export type StatsSortField = (typeof statsSortFields)[number];

export type StatsSort = {
  field: StatsSortField;
  ascending: boolean;
};

export type IndexedStatsRow = TestStatsRow & { index: number };

export function formatTestDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

export function formatStatsDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function successRatePercent(successRate: number): number {
  return Math.round(Math.min(1, Math.max(0, successRate)) * 100);
}

export function daysAgo(iso: string | null, nowMs: number): number | null {
  if (!iso) {
    return null;
  }
  const then = Date.parse(iso);
  if (Number.isNaN(then)) {
    return null;
  }
  return Math.max(0, Math.floor((nowMs - then) / 86_400_000));
}

export function daysAgoLabel(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

export function statsHistoryHref(projectId: number, testcaseId: string, fullName: string): string {
  const id = testcaseId.trim() || fullName.trim();
  return `/projects/${projectId}/stats/${encodeURIComponent(id)}`;
}

export function statsRowMatchesId(
  row: Pick<TestStatsRow, "testcaseId" | "fullName">,
  id: string,
): boolean {
  const value = id.trim();
  return value !== "" && (row.testcaseId === value || row.fullName === value);
}

export function nextStatsSort(current: StatsSort | null, field: StatsSortField): StatsSort {
  if (current?.field === field) {
    return { field, ascending: !current.ascending };
  }
  return { field, ascending: true };
}

export function indexStatsRows(rows: readonly TestStatsRow[]): IndexedStatsRow[] {
  return rows.map((row, index) => ({ ...row, index: index + 1 }));
}

export function sortStatsRows(rows: readonly IndexedStatsRow[], sort: StatsSort | null): IndexedStatsRow[] {
  const copy = [...rows];
  if (!sort) {
    return copy;
  }
  const direction = sort.ascending ? 1 : -1;
  copy.sort((left, right) => direction * compareStatsRows(left, right, sort.field));
  return copy;
}

function compareStatsRows(left: IndexedStatsRow, right: IndexedStatsRow, field: StatsSortField): number {
  if (field === "index") {
    return left.index - right.index;
  }
  if (field === "test") {
    return left.shortName.localeCompare(right.shortName) || left.fullName.localeCompare(right.fullName);
  }
  if (field === "avgTries") {
    return left.avgAttempts - right.avgAttempts;
  }
  if (field === "avgDuration") {
    return left.avgDurationMs - right.avgDurationMs;
  }
  if (field === "successRate") {
    return left.successRate - right.successRate || left.successRuns - right.successRuns;
  }
  if (field === "lastRun") {
    return compareIso(left.lastRunAt, right.lastRunAt);
  }
  return compareIso(left.lastSuccessAt, right.lastSuccessAt);
}

function compareIso(left: string | null, right: string | null): number {
  if (left == null && right == null) {
    return 0;
  }
  if (left == null) {
    return 1;
  }
  if (right == null) {
    return -1;
  }
  return Date.parse(left) - Date.parse(right);
}
