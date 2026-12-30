import { z } from "zod";

export const testcaseCustomFieldTypes = ["text", "textArea", "select", "multiSelect", "boolean"] as const;
export type TestcaseCustomFieldType = (typeof testcaseCustomFieldTypes)[number];

export const testcaseFieldIconNames = [
  "Circle", "Check", "X", "Clock", "AlertCircle", "CircleCheck", "CircleX", "Flag", "Star", "ShieldCheck", "Sparkles",
] as const;
export type TestcaseFieldIconName = string;

export const testcaseFieldSectionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(100),
  visible: z.boolean().default(true),
  hiddenFieldIds: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
});

export const defaultTestcaseFieldSections: TestcaseFieldSection[] = [
  { id: "general", name: "General", visible: true, hiddenFieldIds: [] },
  { id: "automation", name: "Automation", visible: true, hiddenFieldIds: [] },
  { id: "source", name: "Source", visible: true, hiddenFieldIds: [] },
  { id: "other", name: "Other", visible: true, hiddenFieldIds: [] },
];

export const testcaseFieldOptionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(100),
  icon: z.string().trim().max(80).default("Circle"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#64748b"),
});

export const testcaseBaseOptionSchema = z.object({
  label: z.string().trim().min(1).max(100),
  icon: z.string().trim().max(80).default("Circle"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#64748b"),
});

export const testcaseCustomFieldSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  sectionId: z.string().trim().min(1).max(80),
  type: z.enum(testcaseCustomFieldTypes),
  options: z.array(testcaseFieldOptionSchema).max(100).default([]),
});

export const testcaseCustomFieldValueSchema = z.union([
  z.string().max(8000),
  z.array(z.string().max(80)).max(100),
  z.boolean(),
]);

export const testcaseCustomFieldsSchema = z.record(z.string(), testcaseCustomFieldValueSchema).default({});

export type TestcaseFieldSection = z.infer<typeof testcaseFieldSectionSchema>;
export type TestcaseFieldOption = z.infer<typeof testcaseFieldOptionSchema>;
export type TestcaseBaseOption = z.infer<typeof testcaseBaseOptionSchema>;
export type TestcaseCustomField = z.infer<typeof testcaseCustomFieldSchema>;
export type TestcaseCustomFieldValue = z.infer<typeof testcaseCustomFieldValueSchema>;
export type TestcaseCustomFields = z.infer<typeof testcaseCustomFieldsSchema>;

export function normalizeTestcaseCustomFieldValues(
  fields: readonly TestcaseCustomField[],
  values: TestcaseCustomFields,
): TestcaseCustomFields {
  const definitions = new Map(fields.map((field) => [field.id, field]));
  const normalized: TestcaseCustomFields = {};
  for (const [id, value] of Object.entries(values)) {
    const field = definitions.get(id);
    if (!field) continue;
    const optionIds = new Set(field.options.map((option) => option.id));
    if (field.type === "text" || field.type === "textArea") {
      if (typeof value === "string") normalized[id] = value;
    } else if (field.type === "boolean") {
      if (typeof value === "boolean") normalized[id] = value;
    } else if (field.type === "select") {
      if (typeof value === "string" && (value === "" || optionIds.has(value))) normalized[id] = value;
    } else if (Array.isArray(value) && value.every((optionId) => optionIds.has(optionId))) {
      normalized[id] = value;
    }
  }
  return normalized;
}
