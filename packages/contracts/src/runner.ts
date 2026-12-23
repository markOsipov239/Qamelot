import { z } from "zod";

import { testResultNameLimit, testResultStatuses } from "./results.js";

export const runnerTestListItemSchema = z.object({
  testId: z.string().trim().max(200).optional().default(""),
  title: z.string().trim().max(testResultNameLimit).optional().default(""),
  fullName: z.string().trim().min(1).max(testResultNameLimit),
});

export const runnerStartWriteSchema = z.object({
  testRunId: z.string().regex(/^\d{1,16}$/).optional(),
  branch: z.string().trim().max(200).optional().default(""),
  commit: z.string().trim().max(200).optional().default(""),
  environment: z.string().trim().max(200).optional().default(""),
  retries: z.number().int().nonnegative().optional().default(1),
  parallelThreads: z.number().int().positive().optional().default(1),
  params: z.array(z.object({ name: z.string(), value: z.string() })).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  runner: z.string().trim().min(1).max(200),
  threads: z.array(z.string().trim().min(1).max(200)).max(200).optional().default([]),
  cicdJobId: z.string().trim().max(200).optional().default(""),
  testList: z.array(runnerTestListItemSchema).max(50_000),
});

export const runnerClaimWriteSchema = z.object({
  runner: z.string().trim().min(1).max(200),
  thread: z.string().trim().min(1).max(200),
  maxTests: z.number().int().nonnegative().default(1),
});

export const runnerClaimedTestSchema = z.object({
  resultId: z.string().uuid(),
  testId: z.string(),
  title: z.string(),
  fullName: z.string(),
  attempt: z.number().int().positive(),
});

export const runnerClaimSchema = z.object({
  tests: z.array(runnerClaimedTestSchema),
  leaseUntil: z.string().nullable(),
});

export const runnerResultWriteSchema = z.object({
  resultId: z.string().uuid().optional(),
  fullName: z.string().trim().min(1).max(testResultNameLimit),
  attempt: z.number().int().positive(),
  status: z.enum(["SUCCESS", "FAILURE", "SKIPPED", "PROCESSING"]),
  durationMs: z.number().int().nonnegative().optional().default(0),
  message: z.string().max(20_000).optional().default(""),
  runner: z.string().trim().max(200).optional().default(""),
  thread: z.string().trim().max(200).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  testcaseId: z.string().trim().max(200).optional().default(""),
  done: z.boolean().optional().default(true),
});

export const runnerStepsWriteSchema = z.object({
  resultId: z.string().uuid().optional(),
  fullName: z.string().trim().min(1).max(testResultNameLimit),
  attempt: z.number().int().positive(),
  steps: z.array(z.unknown()),
});

export const runnerAttachmentWriteSchema = z.object({
  resultId: z.string().uuid().optional(),
  fullName: z.string().trim().min(1).max(testResultNameLimit),
  attempt: z.number().int().positive(),
  kind: z.enum(["log", "text", "image"]).default("log"),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().max(200).optional().default("text/plain"),
  contentBase64: z.string().min(1),
});

export const runnerEndWriteSchema = z.object({
  runner: z.string().trim().min(1).max(200),
  hasError: z.boolean().optional().default(false),
});

export const runnerBlockedTestsSchema = z.object({
  tests: z.array(z.object({ fullName: z.string(), testcaseId: z.string() })),
});

export const runnerProjectSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
});

export const runnerTokenSchema = z.object({
  token: z.string(),
  created: z.boolean(),
});

export type RunnerStartWrite = z.infer<typeof runnerStartWriteSchema>;
export type RunnerClaimWrite = z.infer<typeof runnerClaimWriteSchema>;
export type RunnerClaimedTest = z.infer<typeof runnerClaimedTestSchema>;
export type RunnerClaim = z.infer<typeof runnerClaimSchema>;
export type RunnerResultWrite = z.infer<typeof runnerResultWriteSchema>;
export type RunnerStepsWrite = z.infer<typeof runnerStepsWriteSchema>;
export type RunnerEndWrite = z.infer<typeof runnerEndWriteSchema>;
export type RunnerAttachmentWrite = z.infer<typeof runnerAttachmentWriteSchema>;
export type RunnerProject = z.infer<typeof runnerProjectSchema>;

export const runnerResultStatuses = testResultStatuses;
