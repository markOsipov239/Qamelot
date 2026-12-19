import { z } from "zod";

export const databaseStatusSchema = z.object({
  url: z.string(),
  connected: z.boolean(),
});

export const databaseQuerySqlLimit = 20_000;
export const databaseQueryRowLimit = 500;

export const databaseTableSchema = z.object({
  name: z.string(),
  rows: z.number().int().nonnegative(),
  previewSql: z.string(),
});

export const databaseTablesSchema = z.object({
  tables: z.array(databaseTableSchema),
});

export const databaseQuerySchema = z.object({
  sql: z.string().trim().min(1).max(databaseQuerySqlLimit),
});

export const databaseQueryResultSchema = z.object({
  command: z.string(),
  columns: z.array(z.string()),
  rows: z.array(z.array(z.unknown())),
  rowCount: z.number().int().nonnegative(),
  truncated: z.boolean(),
});

export const logLevels = ["error", "warn", "info"] as const;

export const logLineSchema = z.object({
  line: z.number().int().positive(),
  level: z.enum(logLevels),
  traceId: z.string(),
  at: z.string(),
  message: z.string(),
});

export const logPageSchema = z.object({
  lines: z.array(logLineSchema),
});

const levelListSchema = z
  .union([z.string(), z.array(z.enum(logLevels))])
  .optional()
  .transform((value) => {
    if (!value) {
      return [] as (typeof logLevels)[number][];
    }
    const items = Array.isArray(value) ? value : value.split(",");
    return items
      .map((item) => item.trim().toLowerCase())
      .filter((item): item is (typeof logLevels)[number] =>
        (logLevels as readonly string[]).includes(item),
      );
  });

export const logQuerySchema = z.object({
  q: z.string().trim().max(200).default(""),
  limit: z.coerce.number().int().min(1).max(999).default(500),
  levels: levelListSchema,
});

export type DatabaseStatus = z.infer<typeof databaseStatusSchema>;
export type DatabaseTable = z.infer<typeof databaseTableSchema>;
export type DatabaseQuery = z.infer<typeof databaseQuerySchema>;
export type DatabaseQueryResult = z.infer<typeof databaseQueryResultSchema>;
export type LogLine = z.infer<typeof logLineSchema>;
export type LogLevel = (typeof logLevels)[number];
export type LogQuery = z.infer<typeof logQuerySchema>;
