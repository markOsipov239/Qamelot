import type { TestrunTimeline, TestResultListQuery } from "@qamelot/contracts";
import type { DurationGroup } from "./resultLocation";

export type TimelineThread = TestrunTimeline["threads"][number];
export type TimelineItem = TimelineThread["attempts"][number] & { runner: string; thread: string };
export type DurationPlate = { key: string; title: string; items: TimelineItem[] };

export function shortRunner(runner: string) {
  return runner.split(/[\\/]/).filter(Boolean).at(-1) || runner || "Unknown runner";
}

export function timelineItems(timeline: TestrunTimeline, filters: TestResultListQuery): TimelineItem[] {
  const search = (filters.search ?? "").trim().toLocaleLowerCase();
  return timeline.threads.flatMap(({ runner, thread, attempts }) => attempts.map((item) => ({ ...item, runner, thread })))
    .filter((item) => (!search || item.fullName.toLocaleLowerCase().includes(search) || item.testcaseId.toLocaleLowerCase() === search) &&
      (!filters.runner || item.runner === filters.runner) && (!filters.thread || item.thread === filters.thread) &&
      (!filters.statuses.length || filters.statuses.some((status) => status === item.status)));
}

export function durationPlates(items: TimelineItem[], group: DurationGroup): DurationPlate[] {
  const groups = new Map<string, DurationPlate>();
  for (const item of items) {
    const key = group === "none" ? "overall" : group === "runner" ? item.runner : JSON.stringify([item.runner, item.thread]);
    const title = group === "none" ? "Overall" : group === "runner" ? item.runner : `${shortRunner(item.runner)} / ${item.thread || "Unknown thread"}`;
    const plate = groups.get(key) ?? { key, title, items: [] };
    plate.items.push(item);
    groups.set(key, plate);
  }
  return [...groups.values()].sort((a, b) => a.title.localeCompare(b.title)).map((plate) => ({
    ...plate, items: [...plate.items].sort((a, b) => b.durationMs - a.durationMs || a.fullName.localeCompare(b.fullName) || a.attempt - b.attempt),
  }));
}

export function timelineRange(timeline: TestrunTimeline) {
  const times = timeline.threads.flatMap((thread) => thread.attempts.flatMap((item) => [Date.parse(item.startedAt), Date.parse(item.endedAt)]))
    .concat([Date.parse(timeline.startedAt ?? ""), Date.parse(timeline.endedAt ?? "")]).filter(Number.isFinite);
  let start = Infinity, end = -Infinity;
  for (const time of times) { start = Math.min(start, time); end = Math.max(end, time); }
  if (!Number.isFinite(start)) return { start: 0, end: 1 };
  return { start, end: Math.max(start + 1, end) };
}
