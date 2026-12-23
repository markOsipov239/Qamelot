import type { QaResolution, TestResultListQuery, TestResultStatus } from "@qamelot/contracts";

import { resultResolutionLabel, resultStatusLabel } from "./resultUi.ts";

export type ResultFilterChip = {
  key: "status" | "review" | "runner" | "retried" | "blocked";
  label: string;
};

export function resultFilterChips(query: TestResultListQuery): ResultFilterChip[] {
  const chips: ResultFilterChip[] = [];
  if (query.statuses.length > 0) {
    chips.push({ key: "status", label: query.statuses.map(resultStatusLabel).join(", ") });
  }
  if (query.resolutions.length > 0) {
    chips.push({ key: "review", label: query.resolutions.map(resultResolutionLabel).join(", ") });
  }
  if (query.runner) {
    chips.push({
      key: "runner",
      label: query.thread ? `${query.runner} / ${query.thread}` : query.runner,
    });
  }
  if (query.retried === "true") {
    chips.push({ key: "retried", label: "Retried" });
  }
  if (query.retried === "false") {
    chips.push({ key: "retried", label: "No retries" });
  }
  if (query.blocked === "true") {
    chips.push({ key: "blocked", label: "Blocked" });
  }
  if (query.blocked === "false") {
    chips.push({ key: "blocked", label: "Unblocked" });
  }
  return chips;
}

export function clearResultFilter(query: TestResultListQuery, key: ResultFilterChip["key"]): TestResultListQuery {
  if (key === "status") {
    return { ...query, statuses: [], skip: 0 };
  }
  if (key === "review") {
    return { ...query, resolutions: [], reviewed: undefined, skip: 0 };
  }
  if (key === "runner") {
    return { ...query, runner: undefined, thread: undefined, skip: 0 };
  }
  if (key === "blocked") {
    return { ...query, blocked: undefined, skip: 0 };
  }
  return { ...query, retried: undefined, skip: 0 };
}

export function withResultSearch(query: TestResultListQuery, search: string): TestResultListQuery {
  return { ...query, search, skip: 0 };
}

export function clearResultSearch(query: TestResultListQuery): TestResultListQuery {
  return { ...query, search: "", skip: 0 };
}

export function withResultStatuses(query: TestResultListQuery, statuses: TestResultStatus[]): TestResultListQuery {
  return { ...query, statuses, skip: 0 };
}

export function withResultResolutions(query: TestResultListQuery, resolutions: QaResolution[]): TestResultListQuery {
  return { ...query, resolutions, reviewed: undefined, skip: 0 };
}

export function withResultBlocked(
  query: TestResultListQuery,
  blocked: TestResultListQuery["blocked"],
): TestResultListQuery {
  return { ...query, blocked, skip: 0 };
}

export function withResultRunnerThread(
  query: TestResultListQuery,
  runner: string | undefined,
  thread?: string,
): TestResultListQuery {
  return { ...query, runner, thread: thread || undefined, skip: 0 };
}

export function toggleListValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}
