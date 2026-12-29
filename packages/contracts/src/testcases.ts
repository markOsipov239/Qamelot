import { z } from "zod";
import { testcaseCustomFieldsSchema } from "./testcase-fields.js";

export const testcaseTitleLimit = 500;
export const testcaseTextLimit = 8000;
export const testcaseSources = ["qamelot", "external"] as const;
export type TestcaseSource = (typeof testcaseSources)[number];
export const testcaseAutomationStatuses = ["manual", "automated"] as const;
export type TestcaseAutomationStatus = (typeof testcaseAutomationStatuses)[number];
export const testcaseStatuses = ["draft", "review", "needs_changes", "actual", "archive"] as const;
export type TestcaseStatus = (typeof testcaseStatuses)[number];
export const testcaseKeyPrefixSchema = z.string().trim().toUpperCase().max(6).regex(/^[A-Z0-9._-]{1,6}$/).nullable();
export const testcaseRootSettingsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  prefix: testcaseKeyPrefixSchema,
});
export const testcaseRootSettingsWriteSchema = testcaseRootSettingsSchema;

export const testcaseSectionWriteSchema = z.object({
  name: z.string().trim().min(1).max(200),
  parentId: z.string().uuid().nullable().default(null),
  caseKeyPrefix: testcaseKeyPrefixSchema.optional(),
});

export const testcaseSectionSchema = testcaseSectionWriteSchema.extend({
  caseKeyPrefix: z.string().nullable(),
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative().default(0),
});

export const testcaseSectionMoveSchema = z.object({
  sectionId: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  beforeSectionId: z.string().uuid().nullable().optional(),
}).strict();

export const testcaseSectionDeleteSchema = z.object({
  destinationSectionId: z.string().uuid().nullable(),
  deleteCases: z.boolean(),
}).strict();

export const testcaseMoveSchema = z.object({
  caseId: z.string().uuid(),
  sectionId: z.string().uuid().nullable(),
  beforeCaseId: z.string().uuid().nullable().optional(),
}).strict();

export type TestcaseStep = { action: string; expected?: string | null; steps: TestcaseStep[]; templateId?: string };
export const testcaseStepSchema: z.ZodType<TestcaseStep, z.ZodTypeDef, any> = z.lazy(() => z.object({
  action: z.string().trim().min(1).max(testcaseTextLimit),
  expected: z.string().trim().max(testcaseTextLimit).nullable().optional().transform((value) => value === "" ? undefined : value),
  steps: z.array(testcaseStepSchema).max(250).default([]),
  templateId: z.string().uuid().optional(),
}));

export const testcaseStepTemplateWriteSchema = z.object({
  name: z.string().trim().min(1).max(200),
  step: testcaseStepSchema,
}).strict();
export const testcaseStepTemplateSchema = testcaseStepTemplateWriteSchema.extend({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export const testcaseStepTemplateListSchema = z.array(testcaseStepTemplateSchema);

export const testcaseWriteSchema = z.object({
  caseKey: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(testcaseTitleLimit),
  description: z.string().trim().max(testcaseTextLimit).optional().default(""),
  team: z.string().trim().max(200).optional().default(""),
  source: z.enum(testcaseSources).optional().default("qamelot"),
  externalUrl: z.string().trim().max(2000).optional().default(""),
  externalId: z.string().trim().max(200).optional().default(""),
  automationStatus: z.enum(testcaseAutomationStatuses).default("manual"),
  status: z.enum(testcaseStatuses).default("draft"),
  automatedTestName: z.string().trim().max(2000).default(""),
  sectionId: z.string().uuid().nullable().default(null),
  preconditions: z.string().trim().max(testcaseTextLimit).default(""),
  steps: z.array(testcaseStepSchema).max(250).default([]),
  tags: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  customFields: testcaseCustomFieldsSchema,
});

export const testcaseCreateSchema = testcaseWriteSchema.extend({
  caseKey: z.string().trim().min(1).max(200).optional(),
});

export const testcaseAuthorSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string(),
  avatar: z.string(),
}).strict();

export const testcaseSchema = testcaseWriteSchema.extend({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: testcaseAuthorSchema.nullable(),
  updatedBy: testcaseAuthorSchema.nullable(),
});

export const testcaseListSchema = z.object({
  cases: z.array(testcaseSchema),
});

export const testcaseIndexItemSchema = testcaseSchema.pick({
  id: true, sectionId: true, sortOrder: true, caseKey: true, title: true, team: true, tags: true, automationStatus: true, status: true,
});

export const testcaseIndexPageRequestSchema = z.object({
  search: z.string().trim().max(200).default(""),
  expandedSectionIds: z.array(z.string().uuid()).max(10000).default([]),
  rootExpanded: z.boolean().default(true),
  offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(200).default(100),
}).strict();

export const testcaseIndexPageSchema = z.object({
  cases: z.array(testcaseIndexItemSchema),
  directCounts: z.record(z.string(), z.number().int().nonnegative()),
  nextOffset: z.number().int().nonnegative().nullable(),
  nextCaseId: z.string().uuid().nullable(),
  nextSectionId: z.string().uuid().nullable(),
  partialSectionId: z.string().uuid().nullable(),
  partialRoot: z.boolean(),
});

export type TestcaseIndexItem = z.infer<typeof testcaseIndexItemSchema>;
export type TestcaseIndexPageRequest = z.infer<typeof testcaseIndexPageRequestSchema>;
export type TestcaseIndexPage = z.infer<typeof testcaseIndexPageSchema>;
export type TestcaseSectionWrite = z.infer<typeof testcaseSectionWriteSchema>;
export type TestcaseSectionMove = z.infer<typeof testcaseSectionMoveSchema>;
export type TestcaseSectionDelete = z.infer<typeof testcaseSectionDeleteSchema>;
export type TestcaseMove = z.infer<typeof testcaseMoveSchema>;
export type TestcaseSection = z.infer<typeof testcaseSectionSchema>;
export type TestcaseWrite = z.infer<typeof testcaseWriteSchema>;
export type TestcaseCreate = z.infer<typeof testcaseCreateSchema>;
export type Testcase = z.infer<typeof testcaseSchema>;
export type TestcaseStepTemplateWrite = z.infer<typeof testcaseStepTemplateWriteSchema>;
export type TestcaseStepTemplate = z.infer<typeof testcaseStepTemplateSchema>;
