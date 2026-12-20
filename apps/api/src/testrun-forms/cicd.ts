import { gitlabProjectRef, type IntegrationSystem } from "@qamelot/contracts";

import { connectionErrorReason } from "../integrations/check.js";

export type HttpReply = { ok: boolean; status: number; body: string };

export type HttpSend = (
  url: string,
  init: { method?: string; headers: Record<string, string>; body?: string },
) => Promise<HttpReply>;

export type CicdBinding = {
  system: IntegrationSystem;
  config: Record<string, string>;
  secrets: Record<string, string>;
  project: Record<string, string>;
};

const requestTimeoutMs = 12000;
const branchPageSize = 100;
const branchPageLimit = 5;

export async function defaultHttpSend(
  url: string,
  init: { method?: string; headers: Record<string, string>; body?: string },
): Promise<HttpReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
  try {
    const response = await fetch(url, {
      method: init.method ?? "GET",
      headers: init.headers,
      body: init.body,
      signal: controller.signal,
    });
    return { ok: response.ok, status: response.status, body: await response.text() };
  } catch (error) {
    throw new Error(connectionErrorReason(error));
  } finally {
    clearTimeout(timer);
  }
}

export async function listCicdBranches(binding: CicdBinding, http: HttpSend = defaultHttpSend): Promise<string[]> {
  if (binding.system === "gitlab") {
    return listPagedNames(
      http,
      (page) =>
        `${trimUrl(binding.config.baseUrl)}/api/v4/projects/${encodeURIComponent(gitlabProjectRef(binding.project))}/repository/branches?per_page=${branchPageSize}&page=${page}`,
      { "private-token": binding.secrets.token ?? "" },
    );
  }
  if (binding.system === "github") {
    return listPagedNames(
      http,
      (page) =>
        `${trimUrl(binding.config.apiUrl)}/repos/${encodeURIComponent(binding.project.owner ?? "")}/${encodeURIComponent(binding.project.repository ?? "")}/branches?per_page=${branchPageSize}&page=${page}`,
      githubHeaders(binding.secrets.token ?? ""),
    );
  }
  if (binding.system === "teamcity") {
    const reply = await http(
      `${trimUrl(binding.config.baseUrl)}/app/rest/buildTypes/id:${encodeURIComponent(binding.project.jobId ?? "")}/branches`,
      { headers: teamcityHeaders(binding.secrets.token ?? "") },
    );
    if (!reply.ok) {
      throw new Error(reply.body.trim() || `HTTP ${reply.status}`);
    }
    return teamcityBranchNames(reply.body);
  }
  return [];
}

export async function startCicdJob(
  binding: CicdBinding,
  branch: string,
  params: Record<string, string>,
  http: HttpSend = defaultHttpSend,
): Promise<string | null> {
  if (binding.system === "gitlab") {
    const reply = await http(
      `${trimUrl(binding.config.baseUrl)}/api/v4/projects/${encodeURIComponent(gitlabProjectRef(binding.project))}/pipeline`,
      {
        method: "POST",
        headers: { "private-token": binding.secrets.token ?? "", "content-type": "application/json" },
        body: JSON.stringify({
          ref: branch,
          variables: Object.entries(params).map(([key, value]) => ({ key, value })),
        }),
      },
    );
    assertStarted(reply);
    return jsonId(reply.body);
  }
  if (binding.system === "github") {
    const reply = await http(
      `${trimUrl(binding.config.apiUrl)}/repos/${encodeURIComponent(binding.project.owner ?? "")}/${encodeURIComponent(binding.project.repository ?? "")}/actions/workflows/${encodeURIComponent(binding.project.workflow ?? "")}/dispatches`,
      {
        method: "POST",
        headers: { ...githubHeaders(binding.secrets.token ?? ""), "content-type": "application/json" },
        body: JSON.stringify({ ref: branch, inputs: params }),
      },
    );
    assertStarted(reply);
    return null;
  }
  if (binding.system === "teamcity") {
    const reply = await http(`${trimUrl(binding.config.baseUrl)}/app/rest/buildQueue`, {
      method: "POST",
      headers: { ...teamcityHeaders(binding.secrets.token ?? ""), "content-type": "application/json" },
      body: JSON.stringify({
        buildType: { id: binding.project.jobId ?? "" },
        branchName: branch,
        properties: {
          property: Object.entries(params).map(([name, value]) => ({ name, value })),
        },
      }),
    });
    assertStarted(reply);
    return jsonId(reply.body);
  }
  throw new Error("CI integration is not configured");
}

export async function cancelCicdJob(
  binding: CicdBinding,
  jobId: string,
  http: HttpSend = defaultHttpSend,
): Promise<void> {
  if (!jobId) {
    return;
  }
  if (binding.system === "gitlab") {
    const reply = await http(
      `${trimUrl(binding.config.baseUrl)}/api/v4/projects/${encodeURIComponent(gitlabProjectRef(binding.project))}/pipelines/${encodeURIComponent(jobId)}/cancel`,
      {
        method: "POST",
        headers: { "private-token": binding.secrets.token ?? "" },
      },
    );
    assertStarted(reply);
    return;
  }
  if (binding.system === "teamcity") {
    const reply = await http(`${trimUrl(binding.config.baseUrl)}/app/rest/builds/id:${encodeURIComponent(jobId)}`, {
      method: "POST",
      headers: { ...teamcityHeaders(binding.secrets.token ?? ""), "content-type": "application/xml" },
      body: "<buildCancelRequest comment='Canceled from Qamelot' readdIntoQueue='false'/>",
    });
    assertStarted(reply);
    return;
  }
}

async function listPagedNames(
  http: HttpSend,
  urlFor: (page: number) => string,
  headers: Record<string, string>,
): Promise<string[]> {
  const names: string[] = [];
  for (let page = 1; page <= branchPageLimit; page += 1) {
    const reply = await http(urlFor(page), { headers });
    if (!reply.ok) {
      throw new Error(reply.body.trim() || `HTTP ${reply.status}`);
    }
    const pageNames = jsonNames(reply.body);
    names.push(...pageNames);
    if (pageNames.length < branchPageSize) {
      break;
    }
  }
  return names;
}

function jsonNames(body: string): string[] {
  const parsed: unknown = JSON.parse(body);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.flatMap((item) => {
    if (item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string") {
      return [(item as { name: string }).name];
    }
    return [];
  });
}

function teamcityBranchNames(body: string): string[] {
  const parsed: unknown = JSON.parse(body);
  if (!parsed || typeof parsed !== "object") {
    return [];
  }
  const branch = (parsed as { branch?: unknown }).branch;
  const items = Array.isArray(branch) ? branch : branch ? [branch] : [];
  return items.flatMap((item) => {
    if (item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string") {
      return [(item as { name: string }).name];
    }
    return [];
  });
}

function githubHeaders(token: string): Record<string, string> {
  return {
    authorization: `Bearer ${token}`,
    accept: "application/vnd.github+json",
    "user-agent": "qamelot",
  };
}

function teamcityHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, accept: "application/json" };
}

function trimUrl(value: string | undefined): string {
  return (value ?? "").replace(/\/+$/, "");
}

function assertStarted(reply: HttpReply): void {
  if (!reply.ok) {
    throw new Error(reply.body.trim() || `HTTP ${reply.status}`);
  }
}

function jsonId(body: string): string | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && "id" in parsed) {
      const id = (parsed as { id: unknown }).id;
      if (typeof id === "number" || typeof id === "string") {
        return String(id);
      }
    }
  } catch {
    return null;
  }
  return null;
}
