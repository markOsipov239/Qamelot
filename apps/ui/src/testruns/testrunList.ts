import {
  emptyTestrunFilter,
  formatTestrunDateTime,
  formatTestrunDuration,
  testrunListDefaultLimit,
  testrunPrimaryInstant,
  testrunProgressLabel,
  testrunProgressWidths,
  testrunStatusLabels,
  testrunThreadCount,
  type Testrun,
  type TestrunFilter,
  type TestrunListQuery,
  type TestrunStatus,
} from "@qamelot/contracts";

export const testrunPollMs = 120_000;

export function testrunListQuery(filter: TestrunFilter, skip = 0, limit = testrunListDefaultLimit): TestrunListQuery {
  return {
    statuses: filter.statuses,
    branch: filter.branch || undefined,
    commit: filter.commit || undefined,
    environment: filter.environment || undefined,
    tag: filter.tag || undefined,
    skip,
    limit,
  };
}

export function testrunCardTiming(run: Testrun): {
  primaryLabel: string;
  primaryValue: string;
  endedValue: string;
  durationValue: string;
} {
  const primary = testrunPrimaryInstant(run);
  return {
    primaryLabel: primary.kind === "created" ? "Created" : "Started",
    primaryValue: formatTestrunDateTime(primary.at),
    endedValue: run.endedAt ? formatTestrunDateTime(run.endedAt) : "",
    durationValue: formatTestrunDuration(run.durationMs),
  };
}

export function testrunCardProgress(run: Testrun) {
  return {
    label: testrunProgressLabel(run),
    widths: testrunProgressWidths(run),
    successCount: run.successCount,
    failsCount: run.failsCount,
  };
}

export function testrunCardEnvironment(run: Testrun) {
  return {
    branch: run.branch || "—",
    commit: run.commit || "—",
    environment: run.environment || "—",
    runners: run.runners.length,
    threads: testrunThreadCount(run),
    retries: run.retries,
  };
}

export function testrunStatusLabel(status: TestrunStatus): string {
  return testrunStatusLabels[status];
}

export function toggleTestrunStatus(filter: TestrunFilter, status: TestrunStatus): TestrunFilter {
  const statuses = filter.statuses.includes(status)
    ? filter.statuses.filter((item) => item !== status)
    : [...filter.statuses, status];
  return { ...filter, statuses };
}

export function toggleTestrunField(
  filter: TestrunFilter,
  field: "branch" | "commit" | "environment" | "tag",
  value: string,
): TestrunFilter {
  return { ...filter, [field]: filter[field] === value ? "" : value };
}

export function testrunNeedsPoll(runs: readonly Testrun[]): boolean {
  return runs.some((run) => run.status === "CREATED" || run.status === "PROCESSING");
}

export function clearedTestrunFilter(): TestrunFilter {
  return emptyTestrunFilter();
}
