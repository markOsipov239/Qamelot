import {
  emptyTestrunFormParam,
  startFieldsFromForm,
  type TestrunForm,
  type TestrunFormParam,
  type TestrunFormPreset,
  type TestrunParamRole,
  type TestrunParamType,
  type TestrunStartField,
} from "@qamelot/contracts";

export const testrunParamTypeLabels: Record<TestrunParamType, string> = {
  text: "Text",
  textArea: "Text area",
  select: "Select",
  multiSelect: "Multi select",
  boolean: "Boolean",
};

export const testrunParamRoleLabels: Record<TestrunParamRole, string> = {
  testList: "Test list",
  skipTestList: "Skip test list",
  environment: "Environment",
  other: "Other",
};

export type TestrunFormDraft = {
  defaultBranch: string;
  params: TestrunFormParam[];
};

export function draftFromForm(form: Pick<TestrunForm, "defaultBranch" | "params">): TestrunFormDraft {
  return {
    defaultBranch: form.defaultBranch,
    params: form.params.map((param) => ({ ...param, options: [...param.options] })),
  };
}

export function draftFromPreset(preset: TestrunFormPreset): TestrunFormDraft {
  return draftFromForm(preset);
}

export function startStateFromDraft(draft: TestrunFormDraft): { branch: string; fields: TestrunStartField[] } {
  return { branch: draft.defaultBranch, fields: startFieldsFromForm(draft.params) };
}

export function startStateFromRun(
  form: TestrunForm,
  run: { branch: string; params: readonly { name: string; value: string }[] },
): { branch: string; fields: TestrunStartField[] } {
  const values = new Map(run.params.map((param) => [param.name, param.value]));
  return {
    branch: run.branch || form.defaultBranch,
    fields: startFieldsFromForm(form.params).map((field) => ({
      ...field,
      value: values.get(field.name) ?? field.value,
    })),
  };
}

export function addDraftParam(params: readonly TestrunFormParam[]): TestrunFormParam[] {
  return [...params, emptyTestrunFormParam()];
}

export function updateDraftParam(
  params: readonly TestrunFormParam[],
  index: number,
  patch: Partial<TestrunFormParam>,
): TestrunFormParam[] {
  return params.map((param, current) => (current === index ? { ...param, ...patch } : param));
}

export function removeDraftParam(params: readonly TestrunFormParam[], index: number): TestrunFormParam[] {
  return params.filter((_, current) => current !== index);
}

export function setStartFieldValue(fields: readonly TestrunStartField[], index: number, value: string): TestrunStartField[] {
  return fields.map((field, current) => (current === index ? { ...field, value } : field));
}

export function withSelectedTests(fields: TestrunStartField[], tests: readonly string[] | undefined, configured: TestrunFormParam | undefined): TestrunStartField[] {
  if (!tests?.length) return fields;
  if (!configured || configured.muted || configured.role !== "testList") return fields;
  const index = fields.findIndex((field) => field.name === configured.name);
  const value = tests.join("\n");
  if (index < 0) return [...fields, { ...configured, value }];
  return fields.map((field, i) => i === index ? { ...field, role: "testList", value } : field);
}

export function draftsEqual(left: TestrunFormDraft, right: TestrunFormDraft): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function splitTestrunFormPresets(
  presets: readonly TestrunFormPreset[],
  query = "",
): { favorites: TestrunFormPreset[]; personal: TestrunFormPreset[]; public: TestrunFormPreset[] } {
  const needle = query.trim().toLowerCase();
  const visible = presets
    .filter((preset) => needle === "" || preset.name.toLowerCase().includes(needle))
    .slice()
    .sort((left, right) => left.name.localeCompare(right.name));
  return {
    favorites: visible.filter((preset) => preset.favorite),
    personal: visible.filter((preset) => !preset.favorite && preset.visibility === "personal"),
    public: visible.filter((preset) => !preset.favorite && preset.visibility === "public"),
  };
}
