/** Tick positions in milliseconds. Endpoints are always included. */
export function timelineTicks(start: number, end: number, width: number): number[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [start];
  const duration = end - start;
  const intervals = Math.max(1, Math.min(8, Math.floor(width / 145)));
  if (intervals <= 1) return [start, end];
  const raw = duration / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find((factor) => factor * magnitude >= raw) ?? 10) * magnitude);
  const ticks = [start];
  for (let time = start + step; time < end && ticks.length < 9; time += step) {
    if ((time - ticks[ticks.length - 1]!) / duration * width >= 145 && (end - time) / duration * width >= 145) ticks.push(time);
  }
  ticks.push(end);
  return ticks;
}

export function relativeTime(ms: number): string {
  if (!Number.isFinite(ms)) return "—";
  const total = Math.round(Math.abs(ms));
  const hours = Math.floor(total / 3_600_000);
  const minutes = Math.floor(total / 60_000) % 60;
  const seconds = (total % 60_000) / 1000;
  return (ms < 0 && total > 0 ? "−" : "") +
    [hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", `${seconds}s`].filter(Boolean).join(" ");
}

const clockFormats = [false, true].map((milliseconds) => new Intl.DateTimeFormat(undefined, {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  ...(milliseconds ? { fractionalSecondDigits: 3 } : {}),
}));
const dateFormat = new Intl.DateTimeFormat();

export function clockTime(time: number, showDate: boolean, milliseconds: boolean): string {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return "—";
  const clock = clockFormats[milliseconds ? 1 : 0]!.format(date);
  return showDate ? dateFormat.format(date) + " " + clock : clock;
}
