import { z } from "zod";
import { projectAutoTestExportFields } from "./projects.js";

export const testResultStatuses = ["WAITING", "PROCESSING", "SUCCESS", "FAILURE", "SKIPPED"] as const;
export type TestResultStatus = (typeof testResultStatuses)[number];

export const testResultFinalStatuses = ["SUCCESS", "FAILURE", "SKIPPED"] as const;
export type TestResultFinalStatus = (typeof testResultFinalStatuses)[number];

export const qaResolutions = ["Unreviewed", "PassedLocally", "BrokenTest", "EnvironmentProblem", "Bug"] as const;
export type QaResolution = (typeof qaResolutions)[number];

const qaResolutionAliases: Record<string, QaResolution> = {
  Unreviewed: "Unreviewed",
  PassedLocally: "PassedLocally",
  "Passed locally": "PassedLocally",
  BrokenTest: "BrokenTest",
  "Broken test": "BrokenTest",
  NeedRepair: "BrokenTest",
  EnvironmentProblem: "EnvironmentProblem",
  "Environment problem": "EnvironmentProblem",
  TechProblem: "EnvironmentProblem",
  Bug: "Bug",
};

export function normalizeQaResolution(value: string): QaResolution | null {
  return qaResolutionAliases[value] ?? null;
}

export const testResultListModes = ["flat", "tree"] as const;
export type TestResultListMode = (typeof testResultListModes)[number];

export const testResultNameLimit = 500;
export const testResultMessageLimit = 20_000;
export const testResultListDefaultLimit = 50;
export const testResultListMaxLimit = 200;
export const testResultCommentLimit = 4000;
export const defaultExpectedDurationMs = 30_000;
export const claimLeaseMs = 15 * 60_000;
export const claimAutoMaxTests = 20;

export const testResultAttachmentSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["log", "text", "image"]),
  fileName: z.string(),
  contentType: z.string(),
  size: z.number().int().nonnegative(),
});

export const testResultStepSchema: z.ZodType<TestResultStep> = z.lazy(() =>
  z.object({
    id: z.string(),
    name: z.string(),
    result: z.string().optional().default(""),
    durationMs: z.number().int().nonnegative().optional().default(0),
    steps: z.array(testResultStepSchema).optional().default([]),
  }),
);

export type TestResultStep = {
  id: string;
  name: string;
  result?: string;
  durationMs?: number;
  steps?: TestResultStep[];
};

export const testStatusHistoryItemSchema = z.object({
  at: z.string(),
  status: z.enum(testResultStatuses),
  durationMs: z.number().int().nonnegative().nullable(),
  message: z.string(),
  runner: z.string(),
  thread: z.string(),
});

export const testResultRetrySchema = z.object({
  attempt: z.number().int().positive(),
  status: z.enum(testResultStatuses),
  durationMs: z.number().int().nonnegative().nullable(),
  message: z.string(),
  runner: z.string(),
  thread: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  history: z.array(testStatusHistoryItemSchema),
  steps: z.array(testResultStepSchema),
  attachments: z.array(testResultAttachmentSchema),
});

export const testResultSchema = z.object({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  testRunId: z.string(),
  testcaseId: z.string(),
  caseId: z.string().nullable(),
  fullName: z.string(),
  shortName: z.string(),
  title: z.string(),
  status: z.enum(testResultStatuses),
  attempts: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative().nullable(),
  expectedDurationMs: z.number().int().nonnegative(),
  message: z.string(),
  runner: z.string(),
  thread: z.string(),
  tags: z.array(z.string()),
  reviewed: z.boolean(),
  resolution: z.enum(qaResolutions),
  testcaseExportedAt: z.string().nullable().default(null),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
});

export const testResultListSchema = z.object({
  results: z.array(testResultSchema),
  total: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});

export const testResultDetailSchema = testResultSchema.extend({
  retries: z.array(testResultRetrySchema),
  comments: z.array(
    z.object({
      id: z.string().uuid(),
      authorId: z.string(),
      authorName: z.string(),
      body: z.string(),
      createdAt: z.string(),
    }),
  ),
});

export const testResultListQuerySchema = z.object({
  statuses: z.array(z.enum(testResultStatuses)).default([]),
  runner: z.string().trim().max(200).optional(),
  thread: z.string().trim().max(200).optional(),
  tag: z.string().trim().max(200).optional(),
  search: z.string().trim().max(500).optional(),
  reviewed: z.enum(["true", "false"]).optional(),
  resolutions: z.array(z.enum(qaResolutions)).default([]),
  retried: z.enum(["true", "false"]).optional(),
  blocked: z.enum(["true", "false"]).optional(),
  skip: z.number().int().nonnegative().default(0),
  limit: z.number().int().positive().max(testResultListMaxLimit).default(testResultListDefaultLimit),
});

export const testResultReviewWriteSchema = z.object({
  resolution: z.enum(qaResolutions),
});

export const testResultCommentWriteSchema = z.object({
  body: z.string().trim().min(1).max(testResultCommentLimit),
});

export const testResultTestcaseExportSchema = z.object({
  attempt: z.number().int().positive(),
  fields: z.array(z.enum(projectAutoTestExportFields)).min(1).max(projectAutoTestExportFields.length),
}).strict();

export const testResultRunnerFacetSchema = z.object({
  runner: z.string(),
  threads: z.array(z.string()),
});

export const testResultFacetsSchema = z.object({
  runners: z.array(testResultRunnerFacetSchema),
});

export type TestResultAttachment = z.infer<typeof testResultAttachmentSchema>;
export type TestStatusHistoryItem = z.infer<typeof testStatusHistoryItemSchema>;
export type TestResultRetry = z.infer<typeof testResultRetrySchema>;
export type TestResult = z.infer<typeof testResultSchema>;
export type TestResultList = z.infer<typeof testResultListSchema>;
export type TestResultDetail = z.infer<typeof testResultDetailSchema>;
export type TestResultListQuery = z.infer<typeof testResultListQuerySchema>;
export type TestResultReviewWrite = z.infer<typeof testResultReviewWriteSchema>;
export type TestResultCommentWrite = z.infer<typeof testResultCommentWriteSchema>;
export type TestResultTestcaseExport = z.infer<typeof testResultTestcaseExportSchema>;
export type TestResultRunnerFacet = z.infer<typeof testResultRunnerFacetSchema>;
export type TestResultFacets = z.infer<typeof testResultFacetsSchema>;

export function parseTestResultStatuses(value: string | undefined): TestResultStatus[] {
  if (!value?.trim()) {
    return [];
  }
  const seen = new Set<TestResultStatus>();
  for (const part of value.split(",")) {
    const status = part.trim().toUpperCase();
    if ((testResultStatuses as readonly string[]).includes(status)) {
      seen.add(status as TestResultStatus);
    }
  }
  return [...seen];
}

export function normalizeStepDurationMs(durationMs: unknown, duration: unknown): number {
  if (durationMs != null && durationMs !== "") {
    const value = Number(durationMs);
    return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  }
  const seconds = Number(duration ?? 0);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return Math.round(seconds * 1000);
}

export function parseQaResolutions(value: string | undefined): QaResolution[] {
  if (!value?.trim()) {
    return [];
  }
  const seen = new Set<QaResolution>();
  for (const part of value.split(",")) {
    const resolution = normalizeQaResolution(part.trim());
    if (resolution) {
      seen.add(resolution);
    }
  }
  return [...seen];
}

export function groupRunnerThreads(
  rows: readonly { runner: string; thread: string }[],
): TestResultRunnerFacet[] {
  const grouped = new Map<string, Set<string>>();
  for (const row of rows) {
    const runner = row.runner.trim();
    if (!runner) {
      continue;
    }
    const threads = grouped.get(runner) ?? new Set<string>();
    const thread = row.thread.trim();
    if (thread) {
      threads.add(thread);
    }
    grouped.set(runner, threads);
  }
  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([runner, threads]) => ({ runner, threads: [...threads].sort((left, right) => left.localeCompare(right)) }));
}

export function isFinalTestResultStatus(status: string): status is TestResultFinalStatus {
  return (testResultFinalStatuses as readonly string[]).includes(status);
}

export function testResultCountsAsFail(status: TestResultStatus): boolean {
  return status === "FAILURE";
}

export function testResultCountsAsSuccess(status: TestResultStatus): boolean {
  return status === "SUCCESS" || status === "SKIPPED";
}

export function normalizeTestcaseKey(value: string): string {
  return value.trim().replace(/^["']+|["']+$/g, "");
}

export function duplicateRunnerTestNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const name of names) {
    if (seen.has(name)) {
      if (!duplicates.includes(name)) {
        duplicates.push(name);
      }
      continue;
    }
    seen.add(name);
  }
  return duplicates;
}

export function testResultParamSuffix(fullName: string): string {
  const trimmed = fullName.trim();
  const start = trimmed.lastIndexOf("[");
  if (start <= 0 || !trimmed.endsWith("]")) {
    return "";
  }
  return trimmed.slice(start);
}

export function testResultBaseName(fullName: string): string {
  const suffix = testResultParamSuffix(fullName);
  return suffix ? fullName.trim().slice(0, -suffix.length) : fullName.trim();
}

export function testResultTreePath(fullName: string): string[] {
  return fullName
    .split("::")
    .flatMap((part) => part.split(/[\\/]/))
    .flatMap((part) => splitResultTreePart(part))
    .map((part) => part.trim())
    .filter(Boolean);
}

function splitResultTreePart(part: string): string[] {
  const suffix = testResultParamSuffix(part);
  const base = suffix ? part.slice(0, -suffix.length) : part;
  const pieces =
    !base.includes(".") || /\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(base) ? [base] : base.split(".");
  return suffix ? [...pieces, suffix] : pieces;
}

export type TestResultTreeNode = {
  id: string;
  name: string;
  result: TestResult | null;
  children: TestResultTreeNode[];
};

export const testResultTreeNodeKinds = ["folder", "file", "class", "test"] as const;
export type TestResultTreeNodeKind = (typeof testResultTreeNodeKinds)[number];

export function testResultTreeNodeKind(
  node: Pick<TestResultTreeNode, "name" | "result" | "children">,
): TestResultTreeNodeKind {
  if (/\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(node.name)) {
    return "file";
  }
  if (/^[A-Z][A-Za-z0-9_]*$/.test(node.name)) {
    return "class";
  }
  if (node.result && node.children.length === 0) {
    return "test";
  }
  if (node.children.some((child) => child.name?.startsWith("["))) {
    return "test";
  }
  return "folder";
}

export function buildTestResultTree(results: readonly TestResult[]): TestResultTreeNode[] {
  const root: TestResultTreeNode[] = [];
  for (const result of results) {
    const parts = testResultTreePath(result.fullName);
    let level = root;
    let path = "";
    parts.forEach((part, index) => {
      path = path ? `${path}/${part}` : part;
      let node = level.find((item) => item.name === part);
      if (!node) {
        node = { id: path, name: part, result: null, children: [] };
        level.push(node);
      }
      if (index === parts.length - 1) {
        node.result = result;
      }
      level = node.children;
    });
  }
  return root;
}

export function claimBatchCount(input: {
  requested: number;
  remainingCount: number;
  remainingDurationMs: number;
  activeThreads: number;
  nextDurationMs: number;
}): number {
  if (input.remainingCount <= 0) {
    return 0;
  }
  if (input.requested > 0) {
    return Math.min(input.requested, input.remainingCount, claimAutoMaxTests);
  }
  const threads = Math.max(1, input.activeThreads);
  const quota = Math.max(input.nextDurationMs, Math.ceil(input.remainingDurationMs / threads));
  let taken = 0;
  let used = 0;
  while (taken < input.remainingCount && taken < claimAutoMaxTests) {
    const duration = taken === 0 ? input.nextDurationMs : input.nextDurationMs;
    if (taken > 0 && used >= quota) {
      break;
    }
    used += duration;
    taken += 1;
    if (taken === 1 && duration >= quota) {
      break;
    }
  }
  return Math.max(1, taken);
}
