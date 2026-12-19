import { z } from "zod";

import { logLevels } from "./ops.js";

export const searchFilterTtlMs = 24 * 60 * 60 * 1000;
export const searchFilterScopes = ["logs"] as const;

export const logsFilterPayloadSchema = z.object({
  q: z.string().trim().max(200).default(""),
  levels: z.array(z.enum(logLevels)).default([]),
  limit: z.coerce.number().int().min(1).max(999).default(500),
});

export const searchFilterWriteSchema = z.object({
  scope: z.enum(searchFilterScopes),
  payload: logsFilterPayloadSchema,
});

export const searchFilterSchema = z.object({
  id: z.string().uuid(),
  scope: z.enum(searchFilterScopes),
  payload: logsFilterPayloadSchema,
  expiresAt: z.string(),
  path: z.string(),
});

export type SearchFilterScope = (typeof searchFilterScopes)[number];
export type LogsFilterPayload = z.infer<typeof logsFilterPayloadSchema>;
export type SearchFilterWrite = z.infer<typeof searchFilterWriteSchema>;
export type SearchFilter = z.infer<typeof searchFilterSchema>;

const levelQueryPattern = /^(?:level:)?(error|warn|info)$/i;

export function normalizeLogsFilterPayload(payload: LogsFilterPayload): LogsFilterPayload {
  const match = levelQueryPattern.exec(payload.q.trim());
  if (!match?.[1]) {
    return payload;
  }
  const level = match[1].toLowerCase() as LogsFilterPayload["levels"][number];
  return {
    ...payload,
    q: "",
    levels: payload.levels.includes(level) ? payload.levels : [...payload.levels, level],
  };
}

export function searchFilterPath(scope: SearchFilterScope, id: string): string {
  if (scope === "logs") {
    return `/admin/logs?filter=${id}`;
  }
  return `/?filter=${id}`;
}

export function isSearchFilterId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}
