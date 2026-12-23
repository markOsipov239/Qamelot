import { z } from "zod";

export const testcaseTitleLimit = 500;
export const testcaseTextLimit = 8000;
export const testcaseSources = ["qamelot", "external"] as const;
export type TestcaseSource = (typeof testcaseSources)[number];

export const testcaseWriteSchema = z.object({
  caseKey: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(testcaseTitleLimit),
  description: z.string().trim().max(testcaseTextLimit).optional().default(""),
  team: z.string().trim().max(200).optional().default(""),
  source: z.enum(testcaseSources).optional().default("qamelot"),
  externalUrl: z.string().trim().max(2000).optional().default(""),
  externalId: z.string().trim().max(200).optional().default(""),
  legacyId: z.string().trim().max(200).optional().default(""),
});

export const testcaseSchema = testcaseWriteSchema.extend({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const testcaseListSchema = z.object({
  cases: z.array(testcaseSchema),
});

export type TestcaseWrite = z.infer<typeof testcaseWriteSchema>;
export type Testcase = z.infer<typeof testcaseSchema>;
