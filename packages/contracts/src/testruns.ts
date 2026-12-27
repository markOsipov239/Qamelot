import { z } from "zod";

export const testrunStatuses = ["CREATED", "PROCESSING", "FINISHED", "CANCELED", "ERROR"] as const;
export type TestrunStatus = (typeof testrunStatuses)[number];

export const testrunStatusLabels: Record<TestrunStatus, string> = {
  CREATED: "Created",
  PROCESSING: "Processing",
  FINISHED: "Finished",
  CANCELED: "Canceled",
  ERROR: "Error",
};

export const testrunIdLength = 10;
export const testrunListDefaultLimit = 50;
export const testrunListMaxLimit = 200;
export const testrunProgressBarWidth = 220;

export const testrunRunnerSchema = z.object({
  name: z.string(),
  threads: z.array(z.string()).default([]),
  finished: z.boolean().optional(),
  withError: z.boolean().optional(),
});

export const testrunSchema = z.object({
  tmsRunId: z.string().uuid().nullish(),
  id: z.string().regex(/^\d+$/),
  projectId: z.number().int().positive(),
  status: z.enum(testrunStatuses),
  branch: z.string(),
  commit: z.string(),
  environment: z.string(),
  retries: z.number().int().nonnegative(),
  parallelThreads: z.number().int().nonnegative(),
  params: z.array(z.object({ name: z.string(), value: z.string() })),
  tags: z.array(z.string()),
  runners: z.array(testrunRunnerSchema),
  testsCount: z.number().int().nonnegative(),
  successCount: z.number().int().nonnegative(),
  failsCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
});

export const testrunListSchema = z.object({
  testruns: z.array(testrunSchema),
  hasMore: z.boolean(),
});

export const testrunListQuerySchema = z.object({
  statuses: z.array(z.enum(testrunStatuses)).default([]),
  branch: z.string().trim().max(200).optional(),
  commit: z.string().trim().max(200).optional(),
  environment: z.string().trim().max(200).optional(),
  tag: z.string().trim().max(200).optional(),
  skip: z.number().int().nonnegative().default(0),
  limit: z.number().int().positive().max(testrunListMaxLimit).default(testrunListDefaultLimit),
});

export type TestrunRunner = z.infer<typeof testrunRunnerSchema>;
export type Testrun = z.infer<typeof testrunSchema>;
export type TestrunList = z.infer<typeof testrunListSchema>;
export type TestrunListQuery = z.infer<typeof testrunListQuerySchema>;

export type TestrunFilter = {
  statuses: TestrunStatus[];
  branch: string;
  commit: string;
  environment: string;
  tag: string;
};

export function emptyTestrunFilter(): TestrunFilter {
  return { statuses: [], branch: "", commit: "", environment: "", tag: "" };
}

export function currentTestrunMicros(nowMs = Date.now(), extraMicros = 0): bigint {
  return BigInt(nowMs) * 1000n + BigInt(Math.max(0, Math.floor(extraMicros)));
}

export function testrunIdFromMicros(micros: bigint, length = testrunIdLength): string {
  const digits = (micros / 1000n).toString();
  if (digits.length <= length) {
    return digits.padStart(length, "0");
  }
  return digits.slice(-length);
}

export function parseTestrunStatuses(value: string | undefined): TestrunStatus[] {
  if (!value?.trim()) {
    return [];
  }
  const seen = new Set<TestrunStatus>();
  for (const part of value.split(",")) {
    const status = part.trim().toUpperCase();
    if ((testrunStatuses as readonly string[]).includes(status)) {
      seen.add(status as TestrunStatus);
    }
  }
  return [...seen];
}

export function testrunPrimaryInstant(run: Pick<Testrun, "status" | "createdAt" | "startedAt">): {
  kind: "created" | "started";
  at: string;
} {
  if (run.status !== "CREATED" && run.startedAt) {
    return { kind: "started", at: run.startedAt };
  }
  return { kind: "created", at: run.createdAt };
}

export function formatTestrunDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatTestrunDuration(durationMs: number | null): string {
  if (durationMs == null) {
    return "";
  }
  const totalMinutes = Math.max(0, Math.round(durationMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes}m`;
  }
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function testrunProgressWidths(
  tests: Pick<Testrun, "testsCount" | "successCount" | "failsCount">,
  width = testrunProgressBarWidth,
): { success: number; fails: number; rest: number } {
  const total = Math.max(0, tests.testsCount);
  if (total === 0) {
    return { success: 0, fails: 0, rest: width };
  }
  const successCount = Math.min(Math.max(0, tests.successCount), total);
  const failsCount = Math.min(Math.max(0, tests.failsCount), total - successCount);
  const minWidth = 3;
  const success = successCount > 0 ? Math.max((successCount / total) * width, minWidth) : 0;
  const fails = failsCount > 0 ? Math.max((failsCount / total) * width, minWidth) : 0;
  const used = Math.min(width, success + fails);
  return { success, fails, rest: Math.max(0, width - used) };
}

export function testrunProgressLabel(tests: Pick<Testrun, "testsCount" | "successCount" | "failsCount">): string {
  const done = tests.successCount + tests.failsCount;
  if (tests.testsCount > 0 && done < tests.testsCount) {
    return `${done}/${tests.testsCount}`;
  }
  return String(tests.testsCount);
}

export function testrunThreadCount(run: Pick<Testrun, "parallelThreads" | "runners">): number {
  const live = run.runners.reduce((sum, runner) => sum + runner.threads.length, 0);
  if (live > 0) {
    return live;
  }
  return run.parallelThreads;
}

export function testrunMatchesFilter(
  run: Pick<Testrun, "status" | "branch" | "commit" | "environment" | "tags">,
  filter: TestrunFilter,
): boolean {
  if (filter.statuses.length > 0 && !filter.statuses.includes(run.status)) {
    return false;
  }
  if (filter.branch && run.branch !== filter.branch) {
    return false;
  }
  if (filter.commit && run.commit !== filter.commit) {
    return false;
  }
  if (filter.environment && run.environment !== filter.environment) {
    return false;
  }
  if (filter.tag && !run.tags.includes(filter.tag)) {
    return false;
  }
  return true;
}

export function testrunEnvironmentFromParams(
  params: readonly { name: string; value: string }[],
  formParams: readonly { name: string; role: string }[],
): string {
  const environmentName = formParams.find((param) => param.role === "environment")?.name;
  if (!environmentName) {
    return "";
  }
  return params.find((param) => param.name === environmentName)?.value.trim() ?? "";
}

export function testrunIntParam(
  params: readonly { name: string; value: string }[],
  names: readonly string[],
  fallback: number,
): number {
  const wanted = new Set(names.map((name) => name.toUpperCase()));
  for (const param of params) {
    if (!wanted.has(param.name.trim().toUpperCase())) {
      continue;
    }
    const parsed = Number.parseInt(param.value, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return fallback;
}

export function testrunListSearch(query: TestrunListQuery): string {
  const params = new URLSearchParams();
  if (query.statuses.length > 0) {
    params.set("statuses", query.statuses.join(","));
  }
  if (query.branch) {
    params.set("branch", query.branch);
  }
  if (query.commit) {
    params.set("commit", query.commit);
  }
  if (query.environment) {
    params.set("environment", query.environment);
  }
  if (query.tag) {
    params.set("tag", query.tag);
  }
  params.set("skip", String(query.skip));
  params.set("limit", String(query.limit));
  return params.toString();
}
