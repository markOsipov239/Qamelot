import type { BlockedTestHistoryItem } from "@qamelot/contracts";

export type HistoryGroup = {
  id: string;
  events: BlockedTestHistoryItem[];
  startedAt: string;
  endedAt: string | null;
};

const dayMs = 86_400_000;

export function localDayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function historyEventInDayWindow(date: string, days: number, now = new Date()): boolean {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) {
    return false;
  }
  return time >= now.getTime() - days * dayMs && time <= now.getTime();
}

export function groupRelatedHistoryEvents(events: readonly BlockedTestHistoryItem[]): HistoryGroup[] {
  const chronological = [...events].sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));
  const groups: HistoryGroup[] = [];
  let current: HistoryGroup | null = null;

  for (const item of chronological) {
    if (!current) {
      current = startGroup(item);
      continue;
    }
    if (item.event === "block" && current.endedAt) {
      if (localDayKey(current.endedAt) === localDayKey(item.date)) {
        current.endedAt = null;
        current.events.push(item);
      } else {
        groups.push(current);
        current = startGroup(item);
      }
      continue;
    }
    current.events.push(item);
    if (item.event === "unblock") {
      current.endedAt = item.date;
    }
    if (item.event === "block") {
      current.endedAt = null;
    }
  }
  if (current) {
    groups.push(current);
  }
  return groups.reverse();
}

export function blockedDaysForGroup(group: HistoryGroup, days: number, now = new Date()): number {
  const from = now.getTime() - days * dayMs;
  const to = now.getTime();
  const start = new Date(group.startedAt).getTime();
  const end = group.endedAt ? new Date(group.endedAt).getTime() : to;
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return 0;
  }
  const clipStart = Math.max(start, from);
  const clipEnd = Math.min(end, to);
  if (clipEnd < clipStart) {
    return 0;
  }
  if (clipEnd === clipStart) {
    return start <= to && end >= from ? 1 : 0;
  }
  return Math.max(1, Math.ceil((clipEnd - clipStart) / dayMs));
}

export function blockedDaysInPeriod(groups: readonly HistoryGroup[], days: number, now = new Date()): number {
  return groups.reduce((total, group) => total + blockedDaysForGroup(group, days, now), 0);
}

export function historyCountLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export type HistoryCalendarDay = {
  key: string;
  year: number;
  month: number;
  day: number;
  weekday: number;
  blocked: boolean;
};

export function historyCalendarDays(
  groups: readonly HistoryGroup[],
  days: number,
  now = new Date(),
): HistoryCalendarDay[] {
  const end = startOfLocalDay(now);
  const start = addLocalDays(end, 1 - days);
  const result: HistoryCalendarDay[] = [];
  for (let cursor = start; cursor.getTime() <= end.getTime(); cursor = addLocalDays(cursor, 1)) {
    result.push({
      key: localIsoDay(cursor),
      year: cursor.getFullYear(),
      month: cursor.getMonth(),
      day: cursor.getDate(),
      weekday: cursor.getDay(),
      blocked: dayWasBlocked(groups, cursor, now),
    });
  }
  return result;
}

export function historyCalendarWeeks(daysOnCalendar: readonly HistoryCalendarDay[]): (HistoryCalendarDay | null)[][] {
  if (daysOnCalendar.length === 0) {
    return [];
  }
  const weeks: (HistoryCalendarDay | null)[][] = [];
  let week: (HistoryCalendarDay | null)[] = Array.from({ length: daysOnCalendar[0]!.weekday }, () => null);
  for (const day of daysOnCalendar) {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) {
      week.push(null);
    }
    weeks.push(week);
  }
  return weeks;
}

function dayWasBlocked(groups: readonly HistoryGroup[], day: Date, now: Date): boolean {
  const dayStart = day.getTime();
  const dayEnd = addLocalDays(day, 1).getTime();
  return groups.some((group) => {
    const start = new Date(group.startedAt).getTime();
    const end = group.endedAt ? new Date(group.endedAt).getTime() : now.getTime();
    if (Number.isNaN(start) || Number.isNaN(end)) {
      return false;
    }
    return start < dayEnd && end > dayStart;
  });
}

function startOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function addLocalDays(value: Date, days: number): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + days);
}

function localIsoDay(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day}`;
}

function startGroup(item: BlockedTestHistoryItem): HistoryGroup {
  return {
    id: item.id,
    events: [item],
    startedAt: item.date,
    endedAt: item.event === "unblock" ? item.date : null,
  };
}
