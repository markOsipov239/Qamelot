import { z } from "zod";

import { testcaseSchema } from "./testcases.js";
import { testrunSchema } from "./testruns.js";

export const testRunStatuses = ["pending", "passed", "failed", "unstable", "skipped"] as const;
export const testRunStatusSchema = z.enum(testRunStatuses);
export const testRunNameLimit = 200;
export const testRunTextLimit = 8000;
export const testRunCaseLimit = 50_000;

export const testRunWriteSchema = z.object({
  name: z.string().trim().min(1).max(testRunNameLimit),
  description: z.string().trim().max(testRunTextLimit).default(""),
  caseIds: z.array(z.string().uuid()).min(1).max(testRunCaseLimit)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate test case"),
}).strict();

export const testRunUpdateSchema = testRunWriteSchema.partial().extend({
  closed: z.boolean().optional(),
}).refine((input) => Object.keys(input).length > 0, "Empty test run update");

export const testRunResultWriteSchema = z.object({
  status: testRunStatusSchema,
  comment: z.string().trim().max(testRunTextLimit).default(""),
}).strict();

export const testRunLaunchWriteSchema = z.object({
  launchId: z.string().regex(/^\d{1,16}$/),
}).strict();

const count = z.number().int().nonnegative();
export const testRunSummarySchema = z.object({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  name: z.string(),
  description: z.string(),
  closed: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  counts: z.object({ pending: count, passed: count, failed: count, unstable: count, skipped: count }),
  launchCount: count,
});

export const testRunEventSchema = z.object({
  id: z.string().uuid(),
  status: testRunStatusSchema,
  comment: z.string(),
  author: z.string(),
  createdAt: z.string(),
  launchId: z.string().nullable(),
  resultId: z.string().uuid().nullable(),
});

export const testRunItemSchema = z.object({
  testcase: testcaseSchema,
  // Newest first. A planned case without an event is pending.
  history: z.array(testRunEventSchema),
});

export const testRunDetailSchema = testRunSummarySchema.extend({
  items: z.array(testRunItemSchema),
  launches: z.array(testrunSchema),
});

export const testRunListSchema = z.object({ runs: z.array(testRunSummarySchema) });

export type TestRunStatus = z.infer<typeof testRunStatusSchema>;
export type TestRunWrite = z.infer<typeof testRunWriteSchema>;
export type TestRunUpdate = z.infer<typeof testRunUpdateSchema>;
export type TestRunResultWrite = z.infer<typeof testRunResultWriteSchema>;
export type TestRunLaunchWrite = z.infer<typeof testRunLaunchWriteSchema>;
export type TestRunSummary = z.infer<typeof testRunSummarySchema>;
export type TestRunEvent = z.infer<typeof testRunEventSchema>;
export type TestRunItem = z.infer<typeof testRunItemSchema>;
export type TestRunDetail = z.infer<typeof testRunDetailSchema>;
export type TestRunList = z.infer<typeof testRunListSchema>;
