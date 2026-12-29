import {
  testcaseIndexItemSchema, testcaseIndexPageSchema, testcaseRootSettingsSchema, testcaseSchema, testcaseSectionSchema, testcaseStepTemplateListSchema,
  testcaseStepTemplateSchema, type TestcaseCreate, type TestcaseIndexPageRequest, type TestcaseSectionDelete, type TestcaseSectionWrite,
  type TestcaseStepTemplateWrite, type TestcaseWrite,
} from "@qamelot/contracts";

async function request(projectId: number, path: string, method = "GET", data?: unknown): Promise<unknown> {
  const response = await fetch(`/api/v1/projects/${projectId}/${path}`, {
    method,
    headers: data ? { "content-type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || "Could not update the case library");
  }
  return response.json();
}

export async function fetchCaseIndexPage(projectId: number, input: TestcaseIndexPageRequest) {
  return testcaseIndexPageSchema.parse(await request(projectId, "testcase-index/query", "POST", input));
}

export async function fetchCaseIndex(projectId: number) {
  return testcaseIndexItemSchema.array().parse(await request(projectId, "testcase-index"));
}

export async function fetchSections(projectId: number) {
  return testcaseSectionSchema.array().parse(await request(projectId, "testcase-sections"));
}

export async function fetchRootSettings(projectId: number) {
  return testcaseRootSettingsSchema.parse(await request(projectId, "testcase-root-settings"));
}

export async function saveRootSettings(projectId: number, settings: { name: string; prefix: string | null }) {
  return testcaseRootSettingsSchema.parse(await request(projectId, "testcase-root-settings", "PUT", settings));
}

export async function saveSection(projectId: number, input: TestcaseSectionWrite, id?: string) {
  const path = id ? `testcase-sections/${id}` : "testcase-sections";
  return testcaseSectionSchema.parse(await request(projectId, path, id ? "PUT" : "POST", input));
}

export async function fetchStepTemplates(projectId: number) {
  return testcaseStepTemplateListSchema.parse(await request(projectId, "testcase-step-templates"));
}

export async function saveStepTemplate(projectId: number, input: TestcaseStepTemplateWrite, id?: string) {
  const path = id ? `testcase-step-templates/${id}` : "testcase-step-templates";
  return testcaseStepTemplateSchema.parse(await request(projectId, path, id ? "PUT" : "POST", input));
}

export async function updateTestcase(projectId: number, id: string, input: TestcaseWrite) {
  return testcaseSchema.parse(await request(projectId, `testcases/${id}`, "PUT", input));
}

export async function createTestcase(projectId: number, input: TestcaseCreate) {
  return testcaseSchema.parse(await request(projectId, "testcases", "POST", input));
}

export async function moveTestcase(projectId: number, input: { caseId: string; sectionId: string | null; beforeCaseId?: string | null }) {
  return testcaseSchema.parse(await request(projectId, "testcase-order", "PUT", input));
}

export async function moveTestcaseSection(projectId: number, input: { sectionId: string; parentId: string | null; beforeSectionId?: string | null }) {
  return testcaseSectionSchema.parse(await request(projectId, "testcase-section-order", "PUT", input));
}

export function deleteTestcase(projectId: number, id: string) {
  return request(projectId, `testcases/${id}`, "DELETE");
}

export function deleteSection(projectId: number, id: string, input: TestcaseSectionDelete) {
  return request(projectId, `testcase-sections/${id}`, "DELETE", input);
}
