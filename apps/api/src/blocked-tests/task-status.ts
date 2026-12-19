import { trackerIssueKey, type TaskStatus } from "@qamelot/contracts";

import { defaultHttpGet, type HttpGet } from "../integrations/check.js";

const taskStatusBodyLimit = 20_000;

const taskStatusHttpGet: HttpGet = (url, headers) => defaultHttpGet(url, headers, taskStatusBodyLimit);

export type TrackerLookup = {
  system: string;
  baseUrl: string;
  token: string;
};

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

function unknown(task: string): TaskStatus {
  return { task, title: null, statusName: null, statusColor: "default" };
}

function jiraStatusColor(status: { statusColor?: unknown; statusCategory?: { colorName?: unknown } } | undefined): string {
  if (typeof status?.statusColor === "string" && status.statusColor.trim()) {
    return status.statusColor.trim();
  }
  if (typeof status?.statusCategory?.colorName === "string" && status.statusCategory.colorName.trim()) {
    return status.statusCategory.colorName.trim();
  }
  return "default";
}

export function parseJiraStatus(task: string, body: string): TaskStatus {
  try {
    const parsed = JSON.parse(body) as {
      fields?: {
        summary?: unknown;
        status?: { name?: unknown; statusColor?: unknown; statusCategory?: { colorName?: unknown } };
      };
    };
    const title = typeof parsed.fields?.summary === "string" ? parsed.fields.summary : null;
    const statusName = typeof parsed.fields?.status?.name === "string" ? parsed.fields.status.name : null;
    return { task, title, statusName, statusColor: jiraStatusColor(parsed.fields?.status) };
  } catch {
    return unknown(task);
  }
}

export function parseAsanaStatus(task: string, body: string): TaskStatus {
  try {
    const parsed = JSON.parse(body) as { data?: { completed?: unknown; name?: unknown } };
    const title = typeof parsed.data?.name === "string" ? parsed.data.name : null;
    if (parsed.data?.completed === true) {
      return { task, title, statusName: "Completed", statusColor: "default" };
    }
    if (parsed.data?.completed === false) {
      return { task, title, statusName: "Open", statusColor: "default" };
    }
    return { ...unknown(task), title };
  } catch {
    return unknown(task);
  }
}

export async function lookupTaskStatuses(
  tracker: TrackerLookup | null,
  tasks: readonly string[],
  http: HttpGet = taskStatusHttpGet,
): Promise<TaskStatus[]> {
  const unique = [...new Set(tasks.map((task) => task.trim()).filter(Boolean))];
  if (!tracker || unique.length === 0) {
    return unique.map(unknown);
  }
  const statuses: TaskStatus[] = [];
  for (const task of unique) {
    const issueKey = trackerIssueKey(task);
    try {
      if (tracker.system === "jira") {
        const response = await http(
          joinUrl(tracker.baseUrl, `/rest/api/2/issue/${encodeURIComponent(issueKey)}?fields=status,summary`),
          {
            authorization: `Bearer ${tracker.token}`,
            accept: "application/json",
          },
        );
        statuses.push(response.ok ? parseJiraStatus(task, response.body) : unknown(task));
        continue;
      }
      if (tracker.system === "asana") {
        const apiBase = tracker.baseUrl.includes("app.asana.com")
          ? "https://app.asana.com"
          : tracker.baseUrl.replace(/\/+$/, "");
        const response = await http(joinUrl(apiBase, `/api/1.0/tasks/${encodeURIComponent(issueKey)}`), {
          authorization: `Bearer ${tracker.token}`,
          accept: "application/json",
        });
        statuses.push(response.ok ? parseAsanaStatus(task, response.body) : unknown(task));
        continue;
      }
      statuses.push(unknown(task));
    } catch {
      statuses.push(unknown(task));
    }
  }
  return statuses;
}
