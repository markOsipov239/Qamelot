import {
  gitlabProjectRef,
  integrationSystem,
  isHttpUrl,
  missingRequiredFields,
  type IntegrationCheck,
  type IntegrationSystem,
} from "@qamelot/contracts";

export type HttpGet = (
  url: string,
  headers: Record<string, string>,
) => Promise<{ ok: boolean; status: number; body: string }>;

const checkTimeoutMs = 8000;

export function connectionErrorReason(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Connection failed";
  }
  if (error.name === "AbortError") {
    return "Connection timed out";
  }
  const parts = [error.message];
  let cause: unknown = error.cause;
  while (cause instanceof Error) {
    if (cause.name === "AbortError") {
      return "Connection timed out";
    }
    if (cause.message && !parts.includes(cause.message)) {
      parts.push(cause.message);
    }
    if ("code" in cause) {
      const code = String((cause as { code: unknown }).code);
      if (code && !parts.includes(code)) {
        parts.push(code);
      }
    }
    cause = cause.cause;
  }
  if (cause && typeof cause === "object" && "code" in cause) {
    const code = String((cause as { code: unknown }).code);
    if (code && !parts.includes(code)) {
      parts.push(code);
    }
  }
  return parts.filter(Boolean).join(": ") || "Connection failed";
}

export async function defaultHttpGet(
  url: string,
  headers: Record<string, string>,
  bodyLimit = 500,
): Promise<{ ok: boolean; status: number; body: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), checkTimeoutMs);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    const body = await response.text();
    return { ok: response.ok, status: response.status, body: body.slice(0, bodyLimit) };
  } catch (error) {
    throw new Error(connectionErrorReason(error));
  } finally {
    clearTimeout(timer);
  }
}

function fail(reason: string): IntegrationCheck {
  return { ok: false, reason };
}

function ok(): IntegrationCheck {
  return { ok: true, reason: "" };
}

function basic(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

function requireUrl(value: string | undefined, label: string): string | IntegrationCheck {
  const url = value?.trim() ?? "";
  if (!url) {
    return fail(`${label} is required`);
  }
  if (!isHttpUrl(url)) {
    return fail(`${label} must be an http or https URL`);
  }
  return url;
}

async function slackProbe(
  http: HttpGet,
  url: string,
  headers: Record<string, string>,
): Promise<IntegrationCheck> {
  try {
    const response = await http(url, headers);
    try {
      const body = JSON.parse(response.body) as { ok?: boolean; error?: string };
      if (body.ok) {
        return ok();
      }
      return fail(body.error || response.body.trim() || `HTTP ${response.status}`);
    } catch {
      return fail(response.body.trim() || `HTTP ${response.status}`);
    }
  } catch (error) {
    return fail(connectionErrorReason(error));
  }
}

async function jiraProbe(http: HttpGet, url: string, token: string): Promise<IntegrationCheck> {
  return probe(http, url, {
    authorization: `Bearer ${token}`,
    accept: "application/json",
  });
}

async function probe(
  http: HttpGet,
  url: string,
  headers: Record<string, string>,
): Promise<IntegrationCheck> {
  try {
    const response = await http(url, headers);
    if (response.ok) {
      return ok();
    }
    const detail = response.body.trim() || `HTTP ${response.status}`;
    return fail(detail);
  } catch (error) {
    return fail(connectionErrorReason(error));
  }
}

export async function checkIntegrationConnection(input: {
  system: IntegrationSystem;
  config: Record<string, string>;
  secrets: Record<string, string>;
  project?: Record<string, string>;
  http?: HttpGet;
}): Promise<IntegrationCheck> {
  const system = integrationSystem(input.system);
  if (!system) {
    return fail("Unknown integration system");
  }
  if (input.system === "qamelot") {
    return ok();
  }

  const missing = missingRequiredFields(system.globalFields, { ...input.config, ...input.secrets });
  if (missing.length > 0) {
    return fail(`Missing ${missing.join(", ")}`);
  }
  if (input.project) {
    const missingProject = missingRequiredFields(system.projectFields, input.project);
    if (missingProject.length > 0) {
      return fail(`Missing ${missingProject.join(", ")}`);
    }
  }

  const http = input.http ?? defaultHttpGet;
  const config = input.config;
  const secrets = input.secrets;
  const project = input.project;

  if (input.system === "github") {
    const apiUrl = requireUrl(config.apiUrl, "API URL");
    if (typeof apiUrl !== "string") {
      return apiUrl;
    }
    const global = await probe(http, joinUrl(apiUrl, "/user"), {
      authorization: `Bearer ${secrets.token}`,
      accept: "application/vnd.github+json",
      "user-agent": "qamelot",
    });
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(apiUrl, `/repos/${project.owner}/${project.repository}`), {
      authorization: `Bearer ${secrets.token}`,
      accept: "application/vnd.github+json",
      "user-agent": "qamelot",
    });
  }

  if (input.system === "gitlab") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const global = await probe(http, joinUrl(baseUrl, "/api/v4/user"), { "private-token": secrets.token ?? "" });
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(baseUrl, `/api/v4/projects/${encodeURIComponent(gitlabProjectRef(project))}`), {
      "private-token": secrets.token ?? "",
    });
  }

  if (input.system === "teamcity") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const global = await probe(http, joinUrl(baseUrl, "/app/rest/server"), {
      authorization: `Bearer ${secrets.token}`,
      accept: "application/json",
    });
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(baseUrl, `/app/rest/buildTypes/id:${project.jobId}`), {
      authorization: `Bearer ${secrets.token}`,
      accept: "application/json",
    });
  }

  if (input.system === "jira") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const global = await jiraProbe(http, joinUrl(baseUrl, "/rest/api/2/myself"), secrets.apiToken ?? "");
    if (!global.ok || !project) {
      return global;
    }
    return jiraProbe(http, joinUrl(baseUrl, `/rest/api/2/project/${project.projectKey}`), secrets.apiToken ?? "");
  }

  if (input.system === "asana") {
    const global = await probe(http, "https://app.asana.com/api/1.0/users/me", {
      authorization: `Bearer ${secrets.token}`,
    });
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, `https://app.asana.com/api/1.0/projects/${project.project}`, {
      authorization: `Bearer ${secrets.token}`,
    });
  }

  if (input.system === "allure") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const headers = { authorization: `Api-Token ${secrets.apiToken}`, accept: "application/json" };
    const global = await probe(http, joinUrl(baseUrl, "/api/rs/project?size=1"), headers);
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(baseUrl, `/api/rs/project/${project.project}`), headers);
  }

  if (input.system === "qase") {
    const apiUrl = requireUrl(config.apiUrl || "https://api.qase.io", "API URL");
    if (typeof apiUrl !== "string") {
      return apiUrl;
    }
    const headers = { Token: secrets.apiToken ?? "", accept: "application/json" };
    const global = await probe(http, joinUrl(apiUrl, "/v1/project"), headers);
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(apiUrl, `/v1/project/${project.project}`), headers);
  }

  if (input.system === "testrail") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const headers = {
      authorization: basic(config.username ?? "", secrets.apiToken ?? ""),
      accept: "application/json",
    };
    const global = await probe(http, joinUrl(baseUrl, "/index.php?/api/v2/get_projects"), headers);
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(baseUrl, `/index.php?/api/v2/get_project/${project.project}`), headers);
  }

  if (input.system === "testit") {
    const baseUrl = requireUrl(config.baseUrl, "Base URL");
    if (typeof baseUrl !== "string") {
      return baseUrl;
    }
    const headers = { authorization: `PrivateToken ${secrets.apiToken}`, accept: "application/json" };
    const global = await probe(http, joinUrl(baseUrl, "/api/v2/projects"), headers);
    if (!global.ok || !project) {
      return global;
    }
    return probe(http, joinUrl(baseUrl, `/api/v2/projects/${project.project}`), headers);
  }

  if (input.system === "slack") {
    const headers = { authorization: `Bearer ${secrets.token}` };
    const global = await slackProbe(http, "https://slack.com/api/auth.test", headers);
    if (!global.ok || !project) {
      return global;
    }
    return slackProbe(
      http,
      `https://slack.com/api/conversations.info?channel=${encodeURIComponent(project.channel ?? "")}`,
      headers,
    );
  }

  return fail("Unknown integration system");
}
