import { projectAccessSchema, type ProjectAccess, type ProjectAccessWrite } from "@qamelot/contracts";

async function accessRequest(projectId: number, patch?: ProjectAccessWrite): Promise<unknown> {
  const response = await fetch(`/api/v1/projects/${projectId}/access`, patch ? {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  } : undefined);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? "Could not load or update project access");
  }
  return response.json();
}

export async function fetchProjectAccess(projectId: number): Promise<ProjectAccess> {
  return projectAccessSchema.parse(await accessRequest(projectId));
}

export async function saveProjectAccess(projectId: number, input: ProjectAccessWrite): Promise<void> {
  await accessRequest(projectId, input);
}
