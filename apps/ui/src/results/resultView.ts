import {
  blockedTestCovers,
  blockedTestIsActive,
  parseBlockedTasks,
  type BlockedTest,
  type TestResult,
  type TestResultListMode,
  type TestResultRetry,
  type TestResultStatus,
  type TestResultStep,
} from "@qamelot/contracts";

export const resultListWidthDefault = 260;
export const resultListWidthMin = 220;
export const resultListWidthMax = 560;
export const resultListWidthKey = "qamelot.results.listWidth";
export const resultListModeDefault: TestResultListMode = "flat";
export const resultListModeKey = "qamelot.results.listMode";

export function orderedRetries(retries: readonly TestResultRetry[]): TestResultRetry[] {
  return [...retries].sort((left, right) => left.attempt - right.attempt);
}

export function defaultRetryAttempt(retries: readonly TestResultRetry[]): number {
  const ordered = orderedRetries(retries);
  return ordered[ordered.length - 1]?.attempt ?? 1;
}

export function numberedSteps(steps: readonly TestResultStep[], prefix = ""): TestResultStep[] {
  return steps.map((step, index) => {
    const id = step.id.trim() || (prefix ? `${prefix}.${index + 1}` : String(index + 1));
    return {
      ...step,
      id,
      steps: numberedSteps(step.steps ?? [], id),
    };
  });
}

export function findStepLogLine(log: string, stepId: string, afterLine: number | null): number | null {
  const lines = log.split("\n");
  const matches: number[] = [];
  const marker = `Starting step ${stepId}:`;
  lines.forEach((line, index) => {
    if (line.includes(marker)) {
      matches.push(index);
    }
  });
  if (matches.length === 0) {
    return null;
  }
  if (afterLine == null) {
    return matches[0] ?? null;
  }
  return matches.find((line) => line > afterLine) ?? matches[0] ?? null;
}

export function clampResultListWidth(value: number): number {
  if (!Number.isFinite(value)) {
    return resultListWidthDefault;
  }
  return Math.min(resultListWidthMax, Math.max(resultListWidthMin, Math.round(value)));
}

export function resultListWidthAfterDrag(startWidth: number, startX: number, pointerX: number): number {
  return clampResultListWidth(startWidth + (pointerX - startX));
}

export function readResultListWidth(storage: Pick<Storage, "getItem">, key: string): number {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return resultListWidthDefault;
  }
  return clampResultListWidth(Number(raw));
}

export function readResultListMode(storage: Pick<Storage, "getItem">, key: string): TestResultListMode {
  const raw = storage.getItem(key);
  return raw === "tree" || raw === "flat" ? raw : resultListModeDefault;
}

export function testcaseHref(projectId: number, caseId: string | null): string | null {
  return caseId ? `/projects/${projectId}/cases/${caseId}` : null;
}

export const resultStepsWidthMin = 160;
export const resultLogsWidthMin = 120;
export const resultStepsWidthMaxRatio = 0.5;
export const resultStepsHeightMin = 308;
export const resultStepsHeightKey = "qamelot.results.stepsHeight";

export function splitLogLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").split("\n");
}

export function logLineGutterPx(lineCount: number): number {
  const digits = String(Math.max(1, lineCount)).length;
  return Math.max(28, digits * 8 + 12);
}

export function defaultStepsPanelWidth(neededWidth: number, containerWidth: number): number {
  const needed = Number.isFinite(neededWidth) ? Math.ceil(neededWidth) : resultStepsWidthMin;
  return clampStepsPanelWidth(needed, containerWidth, true);
}

export function stepsPanelWidthAfterDrag(
  startWidth: number,
  startX: number,
  pointerX: number,
  containerWidth: number,
): number {
  return clampStepsPanelWidth(startWidth + (pointerX - startX), containerWidth, false);
}

export function clampStepsPanelWidth(value: number, containerWidth: number, limitToDefaultMax: boolean): number {
  const max = stepsPanelMaxWidth(containerWidth, limitToDefaultMax);
  const min = Math.min(resultStepsWidthMin, max);
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function stepsPanelMaxWidth(containerWidth: number, limitToDefaultMax: boolean): number {
  const width = Number.isFinite(containerWidth) ? Math.max(0, containerWidth) : 0;
  if (limitToDefaultMax) {
    return Math.max(1, Math.floor(width * resultStepsWidthMaxRatio));
  }
  return Math.max(1, width - resultLogsWidthMin);
}

export function clampStepsPanelHeight(value: number): number {
  if (!Number.isFinite(value)) {
    return resultStepsHeightMin;
  }
  return Math.max(resultStepsHeightMin, Math.round(value));
}

export function stepsPanelHeightAfterDrag(startHeight: number, startY: number, pointerY: number): number {
  return clampStepsPanelHeight(startHeight + (pointerY - startY));
}

export function readResultStepsHeight(storage: Pick<Storage, "getItem">, key: string): number | null {
  const raw = storage.getItem(key);
  if (raw === null || raw.trim() === "") {
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return null;
  }
  return clampStepsPanelHeight(value);
}

export function resultShowsReview(status: TestResultStatus): boolean {
  return status === "FAILURE";
}

export function blockedTestsForResult(
  tests: readonly BlockedTest[],
  result: Pick<TestResult, "fullName" | "testcaseId" | "shortName">,
): BlockedTest[] {
  return tests.filter((test) => blockedTestCovers(test, result));
}

export function resultIsQuarantined(
  tests: readonly BlockedTest[],
  result: Pick<TestResult, "fullName" | "testcaseId" | "shortName">,
): boolean {
  return blockedTestIsActive(tests, result);
}

export const quarantineTaskTitleLimit = 100;

export function attachmentsSectionTitle(count: number): string {
  return `Attachments (${Math.max(0, count)})`;
}

export function quarantineSectionTitle(count: number): string {
  return `Qarantine (${Math.max(0, count)})`;
}

export function discussionSectionTitle(count: number): string {
  return `Discussion (${Math.max(0, count)})`;
}

export function truncateQuarantineTaskTitle(title: string): string {
  const value = title.trim();
  if (value.length <= quarantineTaskTitleLimit) {
    return value;
  }
  return `${value.slice(0, quarantineTaskTitleLimit)}…`;
}

export function quarantineTaskTooltip(task: string, title: string | null | undefined): string {
  const name = (title ?? "").trim();
  return name ? `${task} ${name}` : task;
}

export function quarantineTasksForBlockedTests(tests: readonly BlockedTest[]): string[] {
  const seen = new Set<string>();
  const tasks: string[] = [];
  for (const test of tests) {
    for (const task of parseBlockedTasks(test.tmsTask)) {
      if (!seen.has(task)) {
        seen.add(task);
        tasks.push(task);
      }
    }
  }
  return tasks;
}

export function formatResultDuration(durationMs: number | null): string {
  const value = Math.max(0, durationMs ?? 0);
  if (value < 1000) {
    return `${value} ms`;
  }
  const totalSeconds = Math.floor(value / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}
