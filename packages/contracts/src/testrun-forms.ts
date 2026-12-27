import { z } from "zod";

export const testrunParamTypes = ["text", "textArea", "select", "multiSelect", "boolean"] as const;
export type TestrunParamType = (typeof testrunParamTypes)[number];

export const testrunParamRoles = ["testList", "skipTestList", "environment", "other"] as const;
export type TestrunParamRole = (typeof testrunParamRoles)[number];

export const testrunFormPresetVisibilities = ["public", "personal"] as const;
export type TestrunFormPresetVisibility = (typeof testrunFormPresetVisibilities)[number];

export const defaultTestrunBranch = "dev";
export const testrunParamNameLimit = 200;
export const testrunParamValueLimit = 8000;
export const testrunParamDescriptionLimit = 2000;
export const testrunParamOptionLimit = 200;
export const testrunFormParamLimit = 50;
export const testrunBranchLimit = 200;
export const testrunPresetNameLimit = 80;
export const testrunMultiSelectSeparator = ", ";

export const testrunFormParamSchema = z.object({
  name: z.string().trim().min(1).max(testrunParamNameLimit),
  type: z.enum(testrunParamTypes).default("text"),
  role: z.enum(testrunParamRoles).default("other"),
  defaultValue: z.string().max(testrunParamValueLimit).default(""),
  options: z.array(z.string().trim().max(testrunParamOptionLimit)).max(100).default([]),
  description: z.string().max(testrunParamDescriptionLimit).default(""),
  readOnly: z.boolean().default(false),
  muted: z.boolean().default(false),
});

export const testrunFormWriteSchema = z.object({
  defaultBranch: z.string().trim().min(1).max(testrunBranchLimit),
  params: z.array(testrunFormParamSchema).max(testrunFormParamLimit),
});

export const testrunFormSchema = testrunFormWriteSchema.extend({
  saved: z.boolean(),
});

export const testrunFormPresetWriteSchema = testrunFormWriteSchema.extend({
  name: z.string().trim().min(1).max(testrunPresetNameLimit),
  visibility: z.enum(testrunFormPresetVisibilities),
});

export const testrunFormPresetSchema = testrunFormPresetWriteSchema.extend({
  id: z.string().uuid(),
  projectId: z.number().int().positive(),
  ownerId: z.string().uuid(),
  favorite: z.boolean(),
});

export const testrunFormPresetListSchema = z.object({
  presets: z.array(testrunFormPresetSchema),
});

export const testrunFormPresetFavoriteWriteSchema = z.object({
  favorite: z.boolean(),
});

export const testrunBranchesSchema = z.object({
  branches: z.array(z.string()),
});

export const testrunStartParamSchema = z.object({
  name: z.string().trim().min(1).max(testrunParamNameLimit),
  value: z.string().max(testrunParamValueLimit),
});

export const testrunStartWriteSchema = z.object({
  tmsRunId: z.string().uuid().optional(),
  branch: z.string().trim().min(1).max(testrunBranchLimit),
  params: z.array(testrunStartParamSchema).max(testrunFormParamLimit),
});

export const testrunStartResultSchema = z.object({
  started: z.boolean(),
  testRunId: z.string(),
  branch: z.string(),
});

export type TestrunFormParam = z.infer<typeof testrunFormParamSchema>;
export type TestrunFormWrite = z.infer<typeof testrunFormWriteSchema>;
export type TestrunForm = z.infer<typeof testrunFormSchema>;
export type TestrunFormPresetWrite = z.infer<typeof testrunFormPresetWriteSchema>;
export type TestrunFormPreset = z.infer<typeof testrunFormPresetSchema>;
export type TestrunStartWrite = z.infer<typeof testrunStartWriteSchema>;
export type TestrunStartResult = z.infer<typeof testrunStartResultSchema>;

export type TestrunStartField = TestrunFormParam & { value: string };

export function emptyTestrunForm(): TestrunForm {
  return { defaultBranch: defaultTestrunBranch, params: [], saved: false };
}

export function emptyTestrunFormParam(): TestrunFormParam {
  return {
    name: "",
    type: "text",
    role: "other",
    defaultValue: "",
    options: [],
    description: "",
    readOnly: false,
    muted: false,
  };
}

export function startFieldsFromForm(params: readonly TestrunFormParam[]): TestrunStartField[] {
  return params.filter((param) => !param.muted).map((param) => ({ ...param, value: param.defaultValue }));
}

export function startPayloadFromFields(
  fields: readonly { name: string; value: string; muted?: boolean }[],
): { name: string; value: string }[] {
  return fields.filter((field) => !field.muted).map((field) => ({ name: field.name, value: field.value }));
}

export function sortTestrunFormPresets(presets: readonly TestrunFormPreset[]): TestrunFormPreset[] {
  return [...presets].sort((left, right) => {
    if (left.favorite !== right.favorite) {
      return left.favorite ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });
}

export function moveTestrunFormParam<T>(params: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= params.length || to >= params.length) {
    return [...params];
  }
  const next = [...params];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function parseTestrunMultiSelect(value: string, options: readonly string[]): string[] {
  if (!value.trim() || options.length === 0) {
    return [];
  }
  return value
    .split(testrunMultiSelectSeparator)
    .map((item) => item.trim())
    .filter((item) => options.includes(item));
}

export function formatTestrunMultiSelect(values: readonly string[]): string {
  return values.join(testrunMultiSelectSeparator);
}

export function blockedTestsFieldValue(fullNames: readonly string[]): string {
  return fullNames.join("\n");
}

export function testrunFormHasEmptyParamName(params: readonly { name: string }[]): boolean {
  return params.some((param) => param.name.trim() === "");
}
