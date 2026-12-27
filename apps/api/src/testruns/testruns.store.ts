import {
  currentTestrunMicros,
  testrunEnvironmentFromParams,
  testrunIdFromMicros,
  testrunIntParam,
  testrunRunnerSchema,
  testrunStatuses,
  type Testrun,
  type TestrunListQuery,
  type TestrunStatus,
} from "@qamelot/contracts";
import { and, desc, eq, inArray, sql } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { projects, testruns } from "../db/schema.js";
import { lockRun } from "../test-runs/lock-run.js";

type TestrunRow = typeof testruns.$inferSelect;

export class TestrunsStore {
  constructor(private readonly db: AppDatabase) {}

  async projectExists(projectId: number): Promise<boolean> {
    const rows = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    return Boolean(rows[0]);
  }

  async create(input: {
    projectId: number;
    tmsRunId?: string;
    branch: string;
    params: { name: string; value: string }[];
    formParams: { name: string; role: string }[];
  }): Promise<Testrun> {
    const createdAt = new Date();
    const id = await this.nextId(createdAt);
    const values: typeof testruns.$inferInsert = {
      id,
      tmsRunId: input.tmsRunId,
      projectId: input.projectId,
      status: "CREATED",
      branch: input.branch,
      commit: "",
      environment: testrunEnvironmentFromParams(input.params, input.formParams),
      retries: testrunIntParam(input.params, ["RETRIES", "RETRY"], 1),
      parallelThreads: testrunIntParam(input.params, ["THREADS", "PARALLEL_THREADS", "PARALLELTHREADS"], 1),
      params: input.params,
      tags: [],
      runners: [],
      testsCount: 0,
      successCount: 0,
      failsCount: 0,
      createdAt,
    };
    return this.db.transaction(async (tx) => {
      if (input.tmsRunId) await lockRun(tx, input.projectId, input.tmsRunId);
      const [created] = await tx.insert(testruns).values(values).returning();
      return toTestrun(created);
    });
  }

  async failStart(projectId: number, id: string): Promise<void> {
    await this.db.update(testruns).set({ status: "ERROR", endedAt: new Date() })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, id), eq(testruns.status, "CREATED")));
  }

  async setCicdJobId(projectId: number, id: string, cicdJobId: string | null): Promise<void> {
    await this.db
      .update(testruns)
      .set({ cicdJobId })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, id)));
  }

  async get(projectId: number, id: string): Promise<Testrun | null> {
    const row = await this.row(projectId, id);
    return row ? toTestrun(row) : null;
  }

  async cicdJobId(projectId: number, id: string): Promise<string | null> {
    const row = await this.row(projectId, id);
    return row?.cicdJobId ?? null;
  }

  private async row(projectId: number, id: string): Promise<TestrunRow | null> {
    const rows = await this.db
      .select()
      .from(testruns)
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, id)))
      .limit(1);
    return rows[0] ?? null;
  }

  async list(projectId: number, query: TestrunListQuery): Promise<{ testruns: Testrun[]; hasMore: boolean }> {
    const filters = [eq(testruns.projectId, projectId)];
    if (query.statuses.length > 0) {
      filters.push(inArray(testruns.status, query.statuses));
    }
    if (query.branch) {
      filters.push(eq(testruns.branch, query.branch));
    }
    if (query.commit) {
      filters.push(eq(testruns.commit, query.commit));
    }
    if (query.environment) {
      filters.push(eq(testruns.environment, query.environment));
    }
    if (query.tag) {
      filters.push(sql`${testruns.tags} @> ${JSON.stringify([query.tag])}::jsonb`);
    }
    const rows = await this.db
      .select()
      .from(testruns)
      .where(and(...filters))
      .orderBy(desc(testruns.id))
      .limit(query.limit + 1)
      .offset(query.skip);
    return {
      testruns: rows.slice(0, query.limit).map(toTestrun),
      hasMore: rows.length > query.limit,
    };
  }

  async cancel(projectId: number, id: string): Promise<Testrun | null> {
    const current = await this.get(projectId, id);
    if (!current) {
      return null;
    }
    const endedAt = new Date();
    const startedAt = current.startedAt ? new Date(current.startedAt) : endedAt;
    await this.db
      .update(testruns)
      .set({
        status: "CANCELED",
        startedAt,
        endedAt,
        durationMs: Math.max(0, endedAt.getTime() - startedAt.getTime()),
      })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, id)));
    return this.get(projectId, id);
  }

  async remove(projectId: number, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(testruns)
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, id)))
      .returning({ id: testruns.id });
    return deleted.length > 0;
  }

  private async nextId(createdAt: Date): Promise<string> {
    const extra = Number(process.hrtime.bigint() % 1000n);
    let micros = currentTestrunMicros(createdAt.getTime(), extra);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const id = testrunIdFromMicros(micros);
      const existing = await this.db.select({ id: testruns.id }).from(testruns).where(eq(testruns.id, id)).limit(1);
      if (!existing[0]) {
        return id;
      }
      micros += 1000n;
    }
    throw new Error("Could not allocate a testrun id");
  }
}

export function toTestrun(row: TestrunRow): Testrun {
  return {
    id: row.id,
    tmsRunId: row.tmsRunId,
    projectId: row.projectId,
    status: asStatus(row.status),
    branch: row.branch,
    commit: row.commit,
    environment: row.environment,
    retries: row.retries,
    parallelThreads: row.parallelThreads,
    params: parseParams(row.params),
    tags: parseTags(row.tags),
    runners: parseRunners(row.runners),
    testsCount: row.testsCount,
    successCount: row.successCount,
    failsCount: row.failsCount,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    durationMs: row.durationMs,
  };
}

function asStatus(value: string): TestrunStatus {
  return (testrunStatuses as readonly string[]).includes(value) ? (value as TestrunStatus) : "ERROR";
}

function parseParams(value: unknown): { name: string; value: string }[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string") {
      return [{ name: (item as { name: string }).name, value: String((item as { value?: unknown }).value ?? "") }];
    }
    return [];
  });
}

function parseTags(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string");
}

function parseRunners(value: unknown): Testrun["runners"] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    const parsed = testrunRunnerSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}
