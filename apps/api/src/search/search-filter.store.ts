import { randomUUID } from "node:crypto";

import {
  logsFilterPayloadSchema,
  normalizeLogsFilterPayload,
  searchFilterPath,
  searchFilterTtlMs,
  type SearchFilter,
  type SearchFilterScope,
  type SearchFilterWrite,
} from "@qamelot/contracts";
import { eq, lt } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { searchFilters } from "../db/schema.js";

export class SearchFilterStore {
  constructor(
    private readonly db: AppDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(userId: string, input: SearchFilterWrite): Promise<SearchFilter> {
    await this.db.delete(searchFilters).where(lt(searchFilters.expiresAt, this.now()));
    const id = randomUUID();
    const expiresAt = new Date(this.now().getTime() + searchFilterTtlMs);
    const payload = normalizeLogsFilterPayload(input.payload);
    await this.db.insert(searchFilters).values({
      id,
      scope: input.scope,
      payload,
      createdBy: userId,
      expiresAt,
    });
    return this.toRecord(id, input.scope, payload, expiresAt);
  }

  async get(id: string): Promise<SearchFilter | null> {
    await this.db.delete(searchFilters).where(lt(searchFilters.expiresAt, this.now()));
    const rows = await this.db.select().from(searchFilters).where(eq(searchFilters.id, id)).limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }
    const payload = logsFilterPayloadSchema.safeParse(row.payload);
    if (!payload.success || row.scope !== "logs") {
      return null;
    }
    return this.toRecord(row.id, "logs", normalizeLogsFilterPayload(payload.data), row.expiresAt);
  }

  private toRecord(
    id: string,
    scope: SearchFilterScope,
    payload: SearchFilter["payload"],
    expiresAt: Date,
  ): SearchFilter {
    return {
      id,
      scope,
      payload,
      expiresAt: expiresAt.toISOString(),
      path: searchFilterPath(scope, id),
    };
  }
}
