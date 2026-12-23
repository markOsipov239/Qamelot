export type DatePeriod = { from: string; to: string };

export function dayText(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function lastThirtyDays(today = new Date()): DatePeriod {
  const start = new Date(today);
  start.setDate(start.getDate() - 29);
  return { from: dayText(start), to: dayText(today) };
}

export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return dayText(date) === value ? date : null;
}

export function validPeriod(period: DatePeriod): boolean {
  return Boolean(parseDay(period.from) && parseDay(period.to) && period.from <= period.to);
}

export function periodBounds(period: DatePeriod): { from: string; to: string } {
  if (!validPeriod(period)) throw new Error("Invalid date period");
  const start = parseDay(period.from)!;
  const end = parseDay(period.to)!;
  start.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 1);
  end.setHours(0, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function monthDays(month: Date): (string | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day > 0 && day <= count ? dayText(new Date(first.getFullYear(), first.getMonth(), day, 12)) : null;
  });
}
