import {
  testRunDetailSchema,
  testRunListSchema,
  type TestRunResultWrite,
  type TestRunUpdate,
  type TestRunWrite,
} from "@qamelot/contracts";

async function request(projectId: number, path: string, method = "GET", input?: unknown) {
  const response = await fetch(`/api/v1/projects/${projectId}/test-runs${path}`, {
    method,
    headers: input ? { "Content-Type": "application/json" } : undefined,
    body: input ? JSON.stringify(input) : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.message === "string" ? body.message : `Test run request failed (${response.status})`);
  }
  return response;
}

export async function listTestRuns(projectId: number) {
  const response = await request(projectId, "");
  return testRunListSchema.parse(await response.json()).runs;
}

export async function getTestRun(projectId: number, runId: string) {
  const response = await request(projectId, `/${runId}`);
  return testRunDetailSchema.parse(await response.json());
}

export async function createTestRun(projectId: number, input: TestRunWrite) {
  const response = await request(projectId, "", "POST", input);
  return testRunDetailSchema.parse(await response.json());
}

export async function updateTestRun(projectId: number, runId: string, input: TestRunUpdate) {
  const response = await request(projectId, `/${runId}`, "PUT", input);
  return testRunDetailSchema.parse(await response.json());
}

export async function saveResult(projectId: number, runId: string, caseId: string, input: TestRunResultWrite) {
  const response = await request(projectId, `/${runId}/results/${caseId}`, "PUT", input);
  return testRunDetailSchema.parse(await response.json());
}

export async function linkLaunch(projectId: number, runId: string, launchId: string) {
  const response = await request(projectId, `/${runId}/launches`, "POST", { launchId });
  return testRunDetailSchema.parse(await response.json());
}

export async function deleteTestRun(projectId: number, runId: string) {
  await request(projectId, `/${runId}`, "DELETE");
}
