import {
  fillIntegrationTemplate,
  trackerIssueKey,
  type BlockedTest,
  type ProjectIntegrationRecord,
  type TaskStatus,
} from "@qamelot/contracts";

import { formatLogDate } from "../logs/formatLogDate.ts";

export const blockedTestPageSizes = [20, 50, 100, -1] as const;

export function authorProfileHref(authorId: string): string | null {
  return authorId ? `/users/${authorId}` : null;
}

export function pageBlockedTests(tests: readonly BlockedTest[], page: number, rowsPerPage: number): BlockedTest[] {
  if (rowsPerPage < 0) {
    return [...tests];
  }
  return tests.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
}

export function daysSinceBlock(blockDate: string, now = new Date()): number {
  const started = new Date(blockDate);
  if (Number.isNaN(started.getTime())) {
    return 0;
  }
  return Math.max(0, Math.floor((now.getTime() - started.getTime()) / 86_400_000));
}

export function formatBlockedTestDate(value: string): string {
  return formatLogDate(value);
}

export function taskStatusLabel(status: TaskStatus | undefined): string {
  return (status?.statusName || "unknown").toUpperCase();
}

const jiraStatusPalette: Record<string, { bg: string; fg: string }> = {
  default: { bg: "#42526e", fg: "#ffffff" },
  "medium-gray": { bg: "#42526e", fg: "#ffffff" },
  "blue-gray": { bg: "#42526e", fg: "#ffffff" },
  new: { bg: "#42526e", fg: "#ffffff" },
  inprogress: { bg: "#0052cc", fg: "#ffffff" },
  yellow: { bg: "#0052cc", fg: "#ffffff" },
  indeterminate: { bg: "#0052cc", fg: "#ffffff" },
  success: { bg: "#00875a", fg: "#ffffff" },
  green: { bg: "#00875a", fg: "#ffffff" },
  done: { bg: "#00875a", fg: "#ffffff" },
  brown: { bg: "#815b3a", fg: "#ffffff" },
  "warm-red": { bg: "#de350b", fg: "#ffffff" },
  red: { bg: "#de350b", fg: "#ffffff" },
};

function hexStatusColor(value: string): { bg: string; fg: string } | null {
  const hex = value.trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
    return null;
  }
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const red = Number.parseInt(full.slice(1, 3), 16);
  const green = Number.parseInt(full.slice(3, 5), 16);
  const blue = Number.parseInt(full.slice(5, 7), 16);
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return { bg: full, fg: luminance > 0.6 ? "#172b4d" : "#ffffff" };
}

export function taskStatusColors(status: TaskStatus | undefined): { bg: string; fg: string } {
  if (!status?.statusName) {
    return { bg: "#5e6c84", fg: "#ffffff" };
  }
  const token = (status.statusColor || "default").trim().toLowerCase();
  return hexStatusColor(token) ?? jiraStatusPalette[token] ?? jiraStatusPalette.default;
}

function templateValues(
  integration: ProjectIntegrationRecord,
  extra: Record<string, string>,
): Record<string, string> {
  return {
    ...integration.globalConfig,
    ...integration.config,
    projectId: String(integration.projectId),
    ...extra,
  };
}

export function blockedTestIssueUrl(
  integrations: readonly ProjectIntegrationRecord[],
  task: string,
): string | null {
  const tracker = integrations.find((item) => item.category === "tracker" && item.templates.issue);
  if (!tracker?.templates.issue || !task.trim()) {
    return null;
  }
  const url = fillIntegrationTemplate(tracker.templates.issue, templateValues(tracker, { issueKey: trackerIssueKey(task) }));
  return url.startsWith("http") ? url : null;
}

export function blockedTestStatsHref(projectId: number, testcaseId: string): string | null {
  const id = testcaseId.trim();
  return id ? `/projects/${projectId}/stats/${encodeURIComponent(id)}` : null;
}

export function blockedTestCaseUrl(
  integrations: readonly ProjectIntegrationRecord[],
  testcaseId: string,
): string | null {
  const tms = integrations.find((item) => item.category === "tms" && item.templates.case);
  if (!tms?.templates.case || !testcaseId.trim()) {
    return null;
  }
  const url = fillIntegrationTemplate(
    tms.templates.case,
    templateValues(tms, { caseId: testcaseId.trim(), testcaseId: testcaseId.trim() }),
  );
  return url.startsWith("http") || url.startsWith("/") ? url : null;
}
