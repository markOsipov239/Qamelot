import { randomUUID } from "node:crypto";

import {
  logsFilterPayloadSchema,
  normalizeLogsFilterPayload,
  qarantineFilterPayloadSchema,
  searchFilterPath,
  searchFilterTtlMs,
  type SearchFilter,
  type SearchFilterWrite,
} from "@qamelot/contracts";
import { eq, lt } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { searchFilters } from "../db/schema.js";

export type SearchFilterAuthor = {
  id: string;
  name: string;
};

export class SearchFilterStore {
  constructor(
    private readonly db: AppDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(author: SearchFilterAuthor, input: SearchFilterWrite): Promise<SearchFilter> {
    await this.db.delete(searchFilters).where(lt(searchFilters.expiresAt, this.now()));
    const id = randomUUID();
    const expiresAt = new Date(this.now().getTime() + searchFilterTtlMs);
    const payload = input.scope === "logs" ? normalizeLogsFilterPayload(input.payload) : input.payload;
    await this.db.insert(searchFilters).values({
      id,
      scope: input.scope,
      name: input.name,
      payload,
      createdBy: author.id,
      authorName: author.name,
      expiresAt,
    });
    const created = this.toRecord({
      id,
      scope: input.scope,
      name: input.name,
      payload,
      createdBy: author.id,
      authorName: author.name,
      expiresAt,
    });
    if (!created) {
      throw new Error("Could not save the filter");
    }
    return created;
  }

  async get(id: string): Promise<SearchFilter | null> {
    await this.db.delete(searchFilters).where(lt(searchFilters.expiresAt, this.now()));
    const rows = await this.db.select().from(searchFilters).where(eq(searchFilters.id, id)).limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }
    return this.toRecord(row);
  }

  private toRecord(row: {
    id: string;
    scope: string;
    name: string;
    payload: unknown;
    createdBy: string;
    authorName: string;
    expiresAt: Date;
  }): SearchFilter | null {
    if (row.scope === "logs") {
      const payload = logsFilterPayloadSchema.safeParse(row.payload);
      if (!payload.success) {
        return null;
      }
      return {
        id: row.id,
        scope: "logs",
        name: row.name,
        authorId: row.createdBy,
        authorName: row.authorName,
        payload: normalizeLogsFilterPayload(payload.data),
        expiresAt: row.expiresAt.toISOString(),
        path: searchFilterPath("logs", row.id),
      };
    }
    if (row.scope === "qarantine") {
      const payload = qarantineFilterPayloadSchema.safeParse(row.payload);
      if (!payload.success) {
        return null;
      }
      return {
        id: row.id,
        scope: "qarantine",
        name: row.name,
        authorId: row.createdBy,
        authorName: row.authorName,
        payload: payload.data,
        expiresAt: row.expiresAt.toISOString(),
        path: searchFilterPath("qarantine", row.id, payload.data.projectId),
      };
    }
    return null;
  }
}
