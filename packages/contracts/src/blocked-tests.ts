import { z } from "zod";

export const blockedTestNameLimit = 500;
export const blockedTestTextLimit = 2000;
export const blockedTestEvents = ["block", "edit", "unblock"] as const;
export type BlockedTestEvent = (typeof blockedTestEvents)[number];

export const blockedTestWriteSchema = z.object({
  fullName: z.string().trim().min(1).max(blockedTestNameLimit),
  testcaseId: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  tmsTask: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  comment: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  branchFilter: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  team: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  allowTrialRuns: z.boolean().optional().default(false),
});

export const blockedTestSchema = blockedTestWriteSchema.extend({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  shortName: z.string(),
  blockDate: z.string(),
  commentAuthorId: z.string().optional().default(""),
  commentAuthorName: z.string().optional().default(""),
});

export const blockedTestListSchema = z.object({
  tests: z.array(blockedTestSchema),
});

export const blockedTestHistoryItemSchema = z.object({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  date: z.string(),
  event: z.enum(blockedTestEvents),
  authorId: z.string().optional().default(""),
  authorName: z.string().optional().default(""),
  blockedTest: blockedTestSchema,
});

export const blockedTestHistorySchema = z.object({
  events: z.array(blockedTestHistoryItemSchema),
});

export const taskStatusRequestSchema = z.object({
  tasks: z.array(z.string().trim().min(1).max(blockedTestTextLimit)).max(200),
});

export const taskStatusSchema = z.object({
  task: z.string(),
  title: z.string().nullable().optional().default(null),
  statusName: z.string().nullable(),
  statusColor: z.string().nullable(),
});

export const blockedTestListQuerySchema = z.object({
  skipTrials: z.union([z.literal("true"), z.literal("false"), z.boolean()]).optional(),
  q: z.string().trim().max(blockedTestTextLimit).optional().default(""),
  task: z.string().trim().max(blockedTestTextLimit).optional().default(""),
});

export const blockedTaskSummarySchema = z.object({
  task: z.string(),
  count: z.number().int().nonnegative(),
  allowTrialRuns: z.boolean(),
});

export const blockedTaskTrialWriteSchema = z.object({
  task: z.string().trim().min(1).max(blockedTestTextLimit),
  allowTrialRuns: z.boolean(),
});

export const blockedTaskBulkResultSchema = z.object({
  task: z.string(),
  count: z.number().int().nonnegative(),
});

export const taskStatusListSchema = z.object({
  statuses: z.array(taskStatusSchema),
});

export type BlockedTestWrite = z.infer<typeof blockedTestWriteSchema>;
export type BlockedTest = z.infer<typeof blockedTestSchema>;
export type BlockedTestHistoryItem = z.infer<typeof blockedTestHistoryItemSchema>;
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type BlockedTestListQuery = z.infer<typeof blockedTestListQuerySchema>;
export type BlockedTaskSummary = z.infer<typeof blockedTaskSummarySchema>;
export type BlockedTaskTrialWrite = z.infer<typeof blockedTaskTrialWriteSchema>;
export type BlockedTaskBulkResult = z.infer<typeof blockedTaskBulkResultSchema>;

export function shortTestName(fullName: string): string {
  const trimmed = fullName.trim();
  if (trimmed.includes("::")) {
    return trimmed.split("::").at(-1) || trimmed;
  }
  const parts = trimmed.split(/[.#/\\]/).filter(Boolean);
  return parts.at(-1) ?? trimmed;
}

export function replaceShortTestName(fullName: string, shortName: string, nextShortName: string): string {
  const next = nextShortName.trim();
  if (!shortName || !fullName.endsWith(shortName)) {
    return next || fullName;
  }
  return `${fullName.slice(0, -shortName.length)}${next}`;
}

export function blockedTestsForRuns(tests: readonly BlockedTest[], skipTrials = false): BlockedTest[] {
  return skipTrials ? tests.filter((test) => !test.allowTrialRuns) : [...tests];
}

export function parseBlockedTokens(value: string): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const item of value.split(/[,\s]+/)) {
    const token = item.trim();
    if (!token || seen.has(token)) {
      continue;
    }
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}

export function formatBlockedTokens(tokens: readonly string[]): string {
  return parseBlockedTokens(tokens.join("\n")).join("\n");
}

export function parseBlockedTasks(value: string): string[] {
  return parseBlockedTokens(value)
    .map((item) => trackerIssueKey(item))
    .filter(Boolean);
}

export function blockedTestHasTask(test: Pick<BlockedTest, "tmsTask">, task: string): boolean {
  const key = trackerIssueKey(task);
  return Boolean(key) && parseBlockedTasks(test.tmsTask).includes(key);
}

function parseBranchRule(raw: string): { include: boolean; pattern: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith("-:")) {
    return { include: false, pattern: trimmed.slice(2) };
  }
  if (trimmed.startsWith("+:")) {
    return { include: true, pattern: trimmed.slice(2) };
  }
  return { include: true, pattern: trimmed };
}

function branchPatternMatch(pattern: string, branch: string): { matched: boolean; wild: number } {
  const star = pattern.indexOf("*");
  if (star < 0) {
    return { matched: pattern === branch, wild: 0 };
  }
  const prefix = pattern.slice(0, star);
  const suffix = pattern.slice(star + 1);
  if (!branch.startsWith(prefix) || !branch.endsWith(suffix) || branch.length < prefix.length + suffix.length) {
    return { matched: false, wild: 0 };
  }
  const wild = branch.length - prefix.length - suffix.length;
  return { matched: wild >= 1, wild };
}

export function branchFilterAccepts(filter: string, branch: string): boolean {
  const name = branch.trim();
  if (!name) {
    return false;
  }
  const rules = parseBlockedTokens(filter);
  if (rules.length === 0) {
    return true;
  }
  const hits = rules.flatMap((rule, index) => {
    const parsed = parseBranchRule(rule);
    const match = branchPatternMatch(parsed.pattern, name);
    return match.matched ? [{ include: parsed.include, exact: !parsed.pattern.includes("*"), wild: match.wild, index }] : [];
  });
  if (hits.length === 0) {
    return false;
  }
  const exact = hits.filter((hit) => hit.exact);
  if (exact.length > 0) {
    return exact[exact.length - 1]!.include;
  }
  const bestWild = Math.min(...hits.map((hit) => hit.wild));
  const best = hits.filter((hit) => hit.wild === bestWild);
  return best[best.length - 1]!.include;
}

function looksLikeBranchQuery(query: string): boolean {
  if (/\s/.test(query) || /^[A-Za-z][A-Za-z0-9]+-\d+$/.test(query)) {
    return false;
  }
  return /[/*]/.test(query) || /^[A-Za-z][A-Za-z0-9._/-]*$/.test(query);
}

export function parseSearchChips(value: string): string[] {
  const seen = new Set<string>();
  const chips: string[] = [];
  for (const item of value.split(/[,\n]+/)) {
    const chip = item.trim();
    if (!chip || seen.has(chip)) {
      continue;
    }
    seen.add(chip);
    chips.push(chip);
  }
  return chips;
}

export function formatSearchChips(chips: readonly string[]): string {
  return parseSearchChips(chips.join("\n")).join(", ");
}

function blockedTestMatchesChip(
  test: Pick<BlockedTest, "branchFilter" | "testcaseId" | "team" | "shortName" | "fullName" | "comment" | "tmsTask">,
  chip: string,
): boolean {
  const needle = chip.trim();
  if (!needle) {
    return true;
  }
  const haystack = [test.branchFilter, test.testcaseId, test.team, test.shortName, test.fullName, test.comment, test.tmsTask]
    .join("\n")
    .toLowerCase();
  if (haystack.includes(needle.toLowerCase())) {
    return true;
  }
  return looksLikeBranchQuery(needle) && branchFilterAccepts(test.branchFilter, needle);
}

export function blockedTestMatchesSearch(
  test: Pick<BlockedTest, "branchFilter" | "testcaseId" | "team" | "shortName" | "fullName" | "comment" | "tmsTask">,
  query: string,
  task = "",
): boolean {
  if (task && !blockedTestHasTask(test, task)) {
    return false;
  }
  return parseSearchChips(query).every((chip) => blockedTestMatchesChip(test, chip));
}

export function trackerIssueKey(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  try {
    const url = new URL(trimmed);
    const browse = url.pathname.match(/\/browse\/([^/]+)/i);
    if (browse?.[1]) {
      return decodeURIComponent(browse[1]);
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

export function blockedTestHistoryMatches(item: BlockedTestHistoryItem, filter: string): boolean {
  return parseSearchChips(filter).every((chip) => blockedTestHistoryMatchesChip(item, chip));
}

function blockedTestHistoryMatchesChip(item: BlockedTestHistoryItem, chip: string): boolean {
  const needle = chip.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  const test = item.blockedTest;
  return [
    item.event,
    test.testcaseId,
    test.fullName,
    test.shortName,
    test.tmsTask,
    test.comment,
    test.commentAuthorName,
    test.branchFilter,
    test.team,
    item.authorName,
  ]
    .join("\n")
    .toLowerCase()
    .includes(needle);
}

export function blockedTestCoversName(blockedFullName: string, testFullName: string): boolean {
  const blocked = blockedFullName.trim();
  const test = testFullName.trim();
  return blocked === test || test.startsWith(`${blocked}[`);
}

export function blockedTestCovers(
  blocked: Pick<BlockedTest, "testcaseId" | "fullName" | "shortName">,
  test: Pick<BlockedTest, "testcaseId" | "fullName" | "shortName">,
): boolean {
  if (blockedTestCoversName(blocked.fullName, test.fullName)) {
    return true;
  }
  if (blocked.fullName.includes("[") || test.fullName.includes("[")) {
    return false;
  }
  return (
    (test.testcaseId !== "" && blocked.testcaseId === test.testcaseId) ||
    blocked.shortName === test.shortName
  );
}

export function relatedBlockedTestEvents(
  events: readonly BlockedTestHistoryItem[],
  test: Pick<BlockedTest, "testcaseId" | "fullName" | "shortName">,
): BlockedTestHistoryItem[] {
  return events.filter((item) => blockedTestCovers(item.blockedTest, test) || blockedTestCovers(test, item.blockedTest));
}

export function blockedTestIsActive(
  tests: readonly BlockedTest[],
  test: Pick<BlockedTest, "testcaseId" | "fullName" | "shortName">,
): boolean {
  return tests.some((item) => blockedTestCovers(item, test));
}

export function resultMatchesBlockedQuery(
  tests: readonly BlockedTest[],
  test: Pick<BlockedTest, "testcaseId" | "fullName" | "shortName">,
  blocked: "true" | "false" | undefined,
): boolean {
  if (!blocked) {
    return true;
  }
  const active = blockedTestIsActive(tests, test);
  return blocked === "true" ? active : !active;
}
