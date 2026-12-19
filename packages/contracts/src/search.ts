import { z } from "zod";

import { logLevels } from "./ops.js";

export const searchFilterTtlMs = 24 * 60 * 60 * 1000;
export const searchFilterScopes = ["logs", "qarantine"] as const;
export const searchFilterNameLimit = 120;

export const logsFilterPayloadSchema = z.object({
  q: z.string().trim().max(200).default(""),
  levels: z.array(z.enum(logLevels)).default([]),
  limit: z.coerce.number().int().min(1).max(999).default(500),
});

export const qarantineFilterPayloadSchema = z.object({
  projectId: z.number().int().positive(),
  q: z.string().trim().max(2000).default(""),
  task: z.string().trim().max(2000).default(""),
});

export const searchFilterWriteSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("logs"),
    name: z.string().trim().min(1).max(searchFilterNameLimit),
    payload: logsFilterPayloadSchema,
  }),
  z.object({
    scope: z.literal("qarantine"),
    name: z.string().trim().min(1).max(searchFilterNameLimit),
    payload: qarantineFilterPayloadSchema,
  }),
]);

const searchFilterBaseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  expiresAt: z.string(),
  path: z.string(),
});

export const searchFilterSchema = z.discriminatedUnion("scope", [
  searchFilterBaseSchema.extend({
    scope: z.literal("logs"),
    payload: logsFilterPayloadSchema,
  }),
  searchFilterBaseSchema.extend({
    scope: z.literal("qarantine"),
    payload: qarantineFilterPayloadSchema,
  }),
]);

export type SearchFilterScope = (typeof searchFilterScopes)[number];
export type LogsFilterPayload = z.infer<typeof logsFilterPayloadSchema>;
export type QarantineFilterPayload = z.infer<typeof qarantineFilterPayloadSchema>;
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

export function searchFilterPath(scope: SearchFilterScope, id: string, projectId?: number): string {
  if (scope === "logs") {
    return `/admin/logs?filter=${id}`;
  }
  if (scope === "qarantine" && projectId) {
    return `/projects/${projectId}/qarantine?filter=${id}`;
  }
  return `/?filter=${id}`;
}

export function isSearchFilterId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}
