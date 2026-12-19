import { parseBlockedTasks, type BlockedTestHistoryItem, type ProjectIntegrationRecord } from "@qamelot/contracts";

import { authorProfileHref, blockedTestCaseUrl, blockedTestIssueUrl, blockedTestStatsHref } from "./qarantineView.ts";
import type { HistoryValueAction } from "./HistoryValue";

export function historyFilterAction(value: string, onFilter: (chip: string) => void): HistoryValueAction | null {
  const chip = value.trim();
  return chip ? { id: "filter", label: "Filter", run: () => onFilter(chip) } : null;
}

export function historyNameActions(
  projectId: number,
  item: BlockedTestHistoryItem,
  onFilter: (chip: string) => void,
  onNavigate: (href: string) => void,
  showFullName = false,
): HistoryValueAction[] {
  const actions: HistoryValueAction[] = [];
  const href = blockedTestStatsHref(projectId, item.blockedTest.testcaseId);
  if (href) {
    actions.push({ id: "open", label: "Open stats", run: () => onNavigate(href) });
  }
  const name = showFullName ? item.blockedTest.fullName : item.blockedTest.shortName;
  const filter = historyFilterAction(name, onFilter);
  if (filter) {
    actions.push(filter);
  }
  return actions;
}

export function historyTestcaseActions(
  item: BlockedTestHistoryItem,
  integrations: readonly ProjectIntegrationRecord[],
  onFilter: (chip: string) => void,
): HistoryValueAction[] {
  const actions: HistoryValueAction[] = [];
  const href = blockedTestCaseUrl(integrations, item.blockedTest.testcaseId);
  if (href) {
    actions.push({
      id: "open",
      label: "Open testcase",
      run: () => {
        window.open(href, href.startsWith("http") ? "_blank" : undefined, "noreferrer");
      },
    });
  }
  const filter = historyFilterAction(item.blockedTest.testcaseId, onFilter);
  if (filter) {
    actions.push(filter);
  }
  return actions;
}

export function historyTaskActions(
  task: string,
  integrations: readonly ProjectIntegrationRecord[],
  onFilter: (chip: string) => void,
): HistoryValueAction[] {
  const actions: HistoryValueAction[] = [];
  const href = blockedTestIssueUrl(integrations, task);
  if (href) {
    actions.push({
      id: "open",
      label: "Open task",
      run: () => {
        window.open(href, "_blank", "noreferrer");
      },
    });
  }
  const filter = historyFilterAction(task, onFilter);
  if (filter) {
    actions.push(filter);
  }
  return actions;
}

export function historyAuthorActions(
  item: BlockedTestHistoryItem,
  onFilter: (chip: string) => void,
): HistoryValueAction[] {
  const actions: HistoryValueAction[] = [];
  const href = authorProfileHref(item.authorId);
  if (href) {
    actions.push({
      id: "open",
      label: "Open profile",
      run: () => {
        window.open(href, "_blank", "noreferrer");
      },
    });
  }
  const filter = historyFilterAction(item.authorName, onFilter);
  if (filter) {
    actions.push(filter);
  }
  return actions;
}

export function historyEventActions(item: BlockedTestHistoryItem, onFilter: (chip: string) => void): HistoryValueAction[] {
  const filter = historyFilterAction(item.event, onFilter);
  return filter ? [filter] : [];
}

export function historyTasks(item: BlockedTestHistoryItem): string[] {
  return parseBlockedTasks(item.blockedTest.tmsTask);
}
