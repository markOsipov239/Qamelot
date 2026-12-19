import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { LogLevel, LogLine } from "@qamelot/contracts";

import { currentTraceId } from "./request-trace.js";

export const logLineLimit = 5000;

const tracedPattern =
  /^(\S+) (ERROR|WARN|INFO) ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{12,16}) (.*)$/i;
const plainPattern = /^(\S+) (ERROR|WARN|INFO) (.*)$/;

export function formatLogLine(at: Date, level: LogLevel, message: string, traceId: string): string {
  const flat = message.replace(/\s+/g, " ").trim();
  return `${at.toISOString()} ${level.toUpperCase()} ${traceId} ${flat}`;
}

export function parseLogLine(line: string, index: number): LogLine | null {
  const traced = tracedPattern.exec(line);
  const plain = traced ? null : plainPattern.exec(line);
  const match = traced ?? plain;
  if (!match) {
    return null;
  }
  const level = match[2]?.toLowerCase();
  if (level !== "error" && level !== "warn" && level !== "info") {
    return null;
  }
  return {
    line: index + 1,
    level,
    traceId: traced ? (traced[3] ?? "") : "",
    at: match[1] ?? "",
    message: (traced ? traced[4] : plain?.[3]) ?? "",
  };
}

export function filterLogLines(
  lines: readonly LogLine[],
  query: string,
  limit: number,
  levels: readonly LogLevel[] = [],
): LogLine[] {
  const needle = query.trim().toLowerCase();
  const allowed = new Set(levels);
  const matched = lines.filter((line) => {
    if (allowed.size > 0 && !allowed.has(line.level)) {
      return false;
    }
    if (!needle) {
      return true;
    }
    return [String(line.line), line.level, line.traceId, line.at, line.message].some((field) =>
      field.toLowerCase().includes(needle),
    );
  });
  return matched.slice(-limit);
}

export class LogFile {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly maxLines = logLineLimit,
  ) {}

  append(level: LogLevel, message: string, at = new Date(), traceId = currentTraceId()): Promise<void> {
    this.queue = this.queue.then(() => this.write(level, message, at, traceId));
    return this.queue;
  }

  async read(query: string, limit: number, levels: readonly LogLevel[] = []): Promise<LogLine[]> {
    await this.queue;
    const lines = await this.load();
    return filterLogLines(lines, query, limit, levels);
  }

  private async write(level: LogLevel, message: string, at: Date, traceId: string): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const current = await this.loadRaw();
    current.push(formatLogLine(at, level, message, traceId));
    const kept = current.slice(-this.maxLines);
    await writeFile(this.filePath, kept.length > 0 ? `${kept.join("\n")}\n` : "", "utf8");
  }

  private async load(): Promise<LogLine[]> {
    const raw = await this.loadRaw();
    return raw.flatMap((line, index) => {
      const parsed = parseLogLine(line, index);
      return parsed ? [parsed] : [];
    });
  }

  private async loadRaw(): Promise<string[]> {
    try {
      const text = await readFile(this.filePath, "utf8");
      return text.split(/\r?\n/).filter((line) => line.length > 0);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  }
}
