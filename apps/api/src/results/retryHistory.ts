import type { TestResultStatus } from "@qamelot/contracts";

export type RetryHistoryItem = {
  at: string;
  status: TestResultStatus;
  durationMs: number | null;
  message: string;
  runner: string;
  thread: string;
};

export function historyAfterStatusWrite(
  existing: readonly RetryHistoryItem[] | null,
  item: RetryHistoryItem,
): RetryHistoryItem[] {
  return existing ? [...existing, item] : [item];
}

export function historyAfterStepsWrite(existing: readonly RetryHistoryItem[] | null): RetryHistoryItem[] {
  return existing ? [...existing] : [];
}

export function visibleRetryHistory(history: readonly RetryHistoryItem[]): RetryHistoryItem[] {
  const visible: RetryHistoryItem[] = [];
  for (const item of history) {
    const previous = visible[visible.length - 1];
    if (previous && sameHistoryState(previous, item)) {
      continue;
    }
    visible.push(item);
  }
  return visible;
}

function sameHistoryState(left: RetryHistoryItem, right: RetryHistoryItem): boolean {
  return (
    left.status === right.status &&
    left.durationMs === right.durationMs &&
    left.message === right.message &&
    left.runner === right.runner &&
    left.thread === right.thread
  );
}
