import { randomUUID } from "node:crypto";

import type { Testcase, TestcaseWrite } from "@qamelot/contracts";
import { and, asc, eq } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { projects, testcases } from "../db/schema.js";

export class TestcasesStore {
  constructor(private readonly db: AppDatabase) {}

  async projectExists(projectId: number): Promise<boolean> {
    const rows = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    return Boolean(rows[0]);
  }

  async list(projectId: number): Promise<Testcase[]> {
    const rows = await this.db.select().from(testcases).where(eq(testcases.projectId, projectId)).orderBy(asc(testcases.caseKey));
    return rows.map(toCase);
  }

  async get(projectId: number, id: string): Promise<Testcase | null> {
    const rows = await this.db
      .select()
      .from(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id)))
      .limit(1);
    return rows[0] ? toCase(rows[0]) : null;
  }

  async getByKey(projectId: number, caseKey: string): Promise<Testcase | null> {
    const rows = await this.db
      .select()
      .from(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.caseKey, caseKey)))
      .limit(1);
    return rows[0] ? toCase(rows[0]) : null;
  }

  async create(projectId: number, input: TestcaseWrite): Promise<Testcase> {
    const now = new Date();
    const id = randomUUID();
    await this.db.insert(testcases).values({
      id,
      projectId,
      caseKey: input.caseKey,
      title: input.title,
      description: input.description,
      team: input.team,
      source: input.source,
      externalUrl: input.externalUrl,
      externalId: input.externalId,
      legacyId: input.legacyId,
      createdAt: now,
      updatedAt: now,
    });
    const created = await this.get(projectId, id);
    if (!created) {
      throw new Error("Could not create the testcase");
    }
    return created;
  }

  async update(projectId: number, id: string, input: TestcaseWrite): Promise<Testcase | null> {
    const current = await this.get(projectId, id);
    if (!current) {
      return null;
    }
    await this.db
      .update(testcases)
      .set({
        caseKey: input.caseKey,
        title: input.title,
        description: input.description,
        team: input.team,
        source: input.source,
        externalUrl: input.externalUrl,
        externalId: input.externalId,
        legacyId: input.legacyId,
        updatedAt: new Date(),
      })
      .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id)));
    return this.get(projectId, id);
  }

  async remove(projectId: number, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(testcases)
      .where(and(eq(testcases.projectId, projectId), eq(testcases.id, id)))
      .returning({ id: testcases.id });
    return deleted.length > 0;
  }
}

function toCase(row: typeof testcases.$inferSelect): Testcase {
  return {
    id: row.id,
    projectId: row.projectId,
    caseKey: row.caseKey,
    title: row.title,
    description: row.description,
    team: row.team,
    source: row.source === "external" ? "external" : "qamelot",
    externalUrl: row.externalUrl,
    externalId: row.externalId,
    legacyId: row.legacyId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
