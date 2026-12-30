import { z } from "zod";

import { ruleTextSchema } from "./agent.js";
import {
  defaultTestcaseFieldSections,
  testcaseBaseOptionSchema,
  testcaseCustomFieldSchema,
  testcaseFieldSectionSchema,
  type TestcaseCustomField,
  type TestcaseBaseOption,
  type TestcaseFieldSection,
} from "./testcase-fields.js";

export const projectNameLimit = 120;
export const projectDescriptionLimit = 2000;
export const projectAvatarLimit = 200_000;
export const projectAutoTestExportFields = [
  "caseKey", "title", "description", "team", "source", "externalUrl", "externalId", "preconditions", "steps", "tags",
  "automationStatus", "automatedTestName", "sectionId", "status",
] as const;
export type ProjectAutoTestExportField = (typeof projectAutoTestExportFields)[number];
export type ProjectAutoTestExportKey = ProjectAutoTestExportField | `customField:${string}`;
export const projectAutoTestExportFieldSchema = z.union([
  z.enum(projectAutoTestExportFields),
  z.string().regex(/^customField:[A-Za-z0-9_-]{1,80}$/).transform((value) => value as `customField:${string}`),
]);
export const projectAutoTestExportFieldLabels: Record<ProjectAutoTestExportField, string> = {
  caseKey: "Case key",
  title: "Title",
  description: "Description",
  team: "Team",
  source: "Source",
  externalUrl: "External link",
  externalId: "External ID",
  preconditions: "Preconditions",
  steps: "Steps",
  tags: "Tags",
  automationStatus: "Automation status",
  automatedTestName: "Linked automated test",
  sectionId: "Section",
  status: "Status",
};

export const projectIdSchema = z.number().int().positive();

export function parseProjectId(value: string): number | null {
  if (!/^[1-9][0-9]*$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

const projectWriteBaseSchema = z.object({
  name: z.string().trim().min(1).max(projectNameLimit),
  description: z.string().trim().max(projectDescriptionLimit),
  avatar: z.string().max(projectAvatarLimit),
  rules: ruleTextSchema,
  autoTestExportEnabled: z.boolean().default(false),
  autoTestExportFields: z.array(projectAutoTestExportFieldSchema).max(projectAutoTestExportFields.length + 500)
    .default(["title", "steps", "automationStatus", "automatedTestName"]),
  testcaseFieldSections: z.array(testcaseFieldSectionSchema).max(100)
    .default(() => defaultTestcaseFieldSections.map((section) => ({ ...section }))),
  testcaseCustomFields: z.array(testcaseCustomFieldSchema).max(500).default([]),
  testcaseTeamOptions: z.array(testcaseBaseOptionSchema).max(100).default([]),
  testcaseTagOptions: z.array(testcaseBaseOptionSchema).max(100).default([]),
});

type ProjectFieldConfig = Pick<z.infer<typeof projectWriteBaseSchema>,
  "testcaseFieldSections" | "testcaseCustomFields" | "testcaseTeamOptions" | "testcaseTagOptions">;

function validateProjectFieldConfig(project: ProjectFieldConfig, context: z.RefinementCtx) {
  const sectionIds = project.testcaseFieldSections.map((section) => section.id);
  const uniqueSectionIds = new Set(sectionIds);
  if (uniqueSectionIds.size !== sectionIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseFieldSections"], message: "Section ids must be unique" });
  }
  const sectionNames = project.testcaseFieldSections.map((section) => section.name.trim().toLowerCase());
  if (new Set(sectionNames).size !== sectionNames.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseFieldSections"], message: "Section names must be unique" });
  }
  for (const requiredId of defaultTestcaseFieldSections.map((section) => section.id)) {
    const required = defaultTestcaseFieldSections.find((section) => section.id === requiredId)!;
    const configured = project.testcaseFieldSections.find((section) => section.id === requiredId);
    if (!configured) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseFieldSections"], message: `Missing default section ${requiredId}` });
    } else if (configured.name !== required.name) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseFieldSections"], message: `Default section ${requiredId} cannot be renamed` });
    }
  }

  const fieldIds = new Set<string>();
  project.testcaseCustomFields.forEach((field, index) => {
    if (fieldIds.has(field.id)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseCustomFields", index, "id"], message: "Field ids must be unique" });
    }
    fieldIds.add(field.id);
    if (!uniqueSectionIds.has(field.sectionId)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseCustomFields", index, "sectionId"], message: "Choose a testcase field section" });
    }
    if ((field.type === "select" || field.type === "multiSelect") && field.options.length === 0) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseCustomFields", index, "options"], message: "Select fields need at least one option" });
    }
    if (new Set(field.options.map((option) => option.id)).size !== field.options.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["testcaseCustomFields", index, "options"], message: "Option ids must be unique" });
    }
  });

  for (const [key, values] of [
    ["testcaseTeamOptions", project.testcaseTeamOptions],
    ["testcaseTagOptions", project.testcaseTagOptions],
  ] as const) {
    const normalized = values.map((value) => value.label.trim().toLowerCase());
    if (new Set(normalized).size !== normalized.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "Option names must be unique" });
    }
  }
}

export const projectWriteSchema = projectWriteBaseSchema.superRefine(validateProjectFieldConfig);

export const projectSchema = projectWriteBaseSchema.extend({
  id: projectIdSchema,
}).superRefine(validateProjectFieldConfig);

export const projectListSchema = z.object({
  projects: z.array(projectSchema),
});

export type ProjectWrite = z.infer<typeof projectWriteSchema>;
export type Project = z.infer<typeof projectSchema>;
export type { TestcaseBaseOption, TestcaseCustomField, TestcaseFieldSection };
