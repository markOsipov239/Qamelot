import { z } from "zod";

export const testStatsSortFields = ["index", "test", "avgTries", "avgDuration", "successRate", "lastRun", "lastSuccess"] as const;
export type TestStatsSortField = (typeof testStatsSortFields)[number];

export const testStatsQuerySchema = z.object({
  search: z.string().trim().max(500).optional().default(""),
  tag: z.string().trim().max(200).optional().default(""),
  branch: z.string().trim().max(200).optional().default(""),
  environment: z.string().trim().max(200).optional().default(""),
  takeLast: z.number().int().positive().max(500).optional().default(50),
  skip: z.number().int().nonnegative().optional().default(0),
  limit: z.number().int().positive().max(200).optional().default(50),
  sort: z.enum(testStatsSortFields).default("index"),
  direction: z.enum(["asc", "desc"]).default("asc"),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
}).refine((query) => !query.from || !query.to || Date.parse(query.from) < Date.parse(query.to), {
  message: "Period end must follow its start",
});

export const testStatsRowSchema = z.object({
  index: z.number().int().positive(),
  fullName: z.string(),
  shortName: z.string(),
  testcaseId: z.string(),
  avgAttempts: z.number(),
  avgDurationMs: z.number(),
  successRate: z.number(),
  successRuns: z.number().int().nonnegative(),
  lastStatus: z.string(),
  lastRunId: z.string(),
  lastSuccessRunId: z.string().nullable(),
  lastRunAt: z.string().nullable(),
  lastSuccessAt: z.string().nullable(),
  runs: z.number().int().nonnegative(),
});

export const testStatsSchema = z.object({
  uniqueTests: z.number().int().nonnegative(),
  successRate: z.number(),
  avgDurationMs: z.number(),
  avgAttempts: z.number(),
  rows: z.array(testStatsRowSchema),
  hasMore: z.boolean(),
});

export const testHistoryItemSchema = z.object({
  testRunId: z.string(),
  resultId: z.string().uuid(),
  status: z.string(),
  attempts: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative().nullable(),
  message: z.string(),
  endedAt: z.string().nullable(),
  branch: z.string(),
  environment: z.string(),
});

export const testHistorySchema = z.object({
  fullName: z.string(),
  items: z.array(testHistoryItemSchema),
});

export const timelineAttemptSchema = z.object({
  resultId: z.string().uuid(),
  fullName: z.string(),
  testcaseId: z.string(),
  status: z.string(),
  attempt: z.number().int().positive(),
  startedAt: z.string(),
  endedAt: z.string(),
  durationMs: z.number().int().nonnegative(),
});

export const timelineThreadSchema = z.object({
  runner: z.string(),
  thread: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  attempts: z.array(timelineAttemptSchema),
});

export const testrunTimelineSchema = z.object({
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  threads: z.array(timelineThreadSchema),
});

export type TestStatsQuery = z.infer<typeof testStatsQuerySchema>;
export type TestStatsRow = z.infer<typeof testStatsRowSchema>;
export type TestStats = z.infer<typeof testStatsSchema>;
export type TestHistory = z.infer<typeof testHistorySchema>;
export type TestrunTimeline = z.infer<typeof testrunTimelineSchema>;
