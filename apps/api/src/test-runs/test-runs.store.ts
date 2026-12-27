import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type {
  TestRunDetail, TestRunItem, TestRunResultWrite, TestRunSummary, TestRunUpdate, TestRunWrite,
} from "@qamelot/contracts";

import type { AppDatabase } from "../db/database.js";
import { testruns } from "../db/schema.js";
import { toTestrun } from "../testruns/testruns.store.js";
import { lockRun } from "./lock-run.js";

type Connection = Pick<AppDatabase, "execute" | "select">;

async function summaries(db: Connection, projectId: number, runId?: string) {
  const { rows } = await db.execute<TestRunSummary>(sql`
    SELECT r.id, r.project_id AS "projectId", r.name, r.description, r.closed,
           to_json(r.created_at) AS "createdAt", to_json(r.updated_at) AS "updatedAt",
           (SELECT count(*)::int FROM testruns t WHERE t.tms_run_id = r.id) AS "launchCount",
           totals.counts
    FROM tms_runs r
    CROSS JOIN LATERAL (
      SELECT json_build_object(
        'pending', count(*) FILTER (WHERE coalesce(last.status, 'pending') = 'pending'),
        'passed', count(*) FILTER (WHERE last.status = 'passed'),
        'failed', count(*) FILTER (WHERE last.status = 'failed'),
        'unstable', count(*) FILTER (WHERE last.status = 'unstable'),
        'skipped', count(*) FILTER (WHERE last.status = 'skipped')
      ) AS counts
      FROM tms_run_cases c LEFT JOIN LATERAL (
        SELECT status FROM tms_run_events e
        WHERE e.run_id = c.run_id AND e.case_id = c.case_id ORDER BY seq DESC LIMIT 1
      ) last ON true WHERE c.run_id = r.id
    ) totals
    WHERE r.project_id = ${projectId} ${runId ? sql`AND r.id = ${runId}` : sql``}
    ORDER BY r.updated_at DESC, r.id`);
  return rows;
}

async function detail(db: Connection, projectId: number, runId: string): Promise<TestRunDetail> {
  const [run] = await summaries(db, projectId, runId);
  if (!run) throw new NotFoundException("Test run not found");
  const items = await db.execute<TestRunItem>(sql`
    SELECT c.snapshot AS testcase, COALESCE((
      SELECT json_agg(json_build_object(
        'id', e.id, 'status', e.status, 'comment', e.comment, 'author', e.author,
        'createdAt', e.created_at, 'launchId', e.launch_id, 'resultId', e.result_id
      ) ORDER BY e.seq DESC)
      FROM tms_run_events e WHERE e.run_id = c.run_id AND e.case_id = c.case_id
    ), '[]') AS history
    FROM tms_run_cases c WHERE run_id = ${runId} ORDER BY position`);
  const launches = await db.select().from(testruns)
    .where(and(eq(testruns.projectId, projectId), eq(testruns.tmsRunId, runId)))
    .orderBy(desc(testruns.createdAt));
  return { ...run, items: items.rows, launches: launches.map(toTestrun) };
}

async function setCases(db: Connection, projectId: number, runId: string, ids: string[]) {
  // Retain original snapshots, including cases already removed from the library.
  const selected = sql`SELECT value::uuid AS id, ordinality AS pos
    FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) WITH ORDINALITY`;
  const withHistory = await db.execute(sql`
    SELECT 1 FROM tms_run_events WHERE run_id = ${runId}
      AND case_id NOT IN (SELECT id FROM (${selected}) requested) LIMIT 1`);
  if (withHistory.rowCount) throw new ConflictException("Cannot remove a test case with recorded results");
  await db.execute(sql`DELETE FROM tms_run_cases WHERE run_id = ${runId}
    AND case_id NOT IN (SELECT id FROM (${selected}) requested)`);
  await db.execute(sql`
    WITH requested AS (${selected})
    UPDATE tms_run_cases c SET position = requested.pos
    FROM requested WHERE c.run_id = ${runId} AND c.case_id = requested.id`);
  await db.execute(sql`
    INSERT INTO tms_run_cases (run_id, case_id, position, snapshot)
    SELECT ${runId}, t.id, requested.pos, jsonb_build_object(
      'id', t.id, 'projectId', t.project_id, 'caseKey', t.case_key, 'title', t.title,
      'description', t.description, 'team', t.team, 'source', t.source,
      'externalUrl', t.external_url, 'externalId', t.external_id,
      'customFields', t.custom_fields, 'createdAt', t.created_at, 'updatedAt', t.updated_at, 'sectionId', t.section_id,
      'preconditions', t.preconditions, 'steps', t.steps, 'tags', t.tags
    )
    FROM (${selected}) requested JOIN testcases t ON t.id = requested.id
    WHERE t.project_id = ${projectId} ON CONFLICT DO NOTHING`);
  const { rows } = await db.execute<{ total: number }>(sql`
    SELECT count(*)::int AS total FROM tms_run_cases WHERE run_id = ${runId}`);
  if (rows[0].total !== ids.length) throw new BadRequestException("Select distinct test cases from this project");
}

export class TestRunsStore {
  constructor(private readonly db: AppDatabase) {}

  async list(projectId: number) {
    return { runs: await summaries(this.db, projectId) };
  }

  get(projectId: number, runId: string) {
    return this.db.transaction((tx) => detail(tx, projectId, runId), {
      isolationLevel: "repeatable read", accessMode: "read only",
    });
  }

  create(projectId: number, input: TestRunWrite) {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ id: string }>(sql`
        INSERT INTO tms_runs(project_id, name, description)
        SELECT id, ${input.name}, ${input.description} FROM projects WHERE id = ${projectId} RETURNING id`);
      if (!rows.length) throw new NotFoundException("Project not found");
      await setCases(tx, projectId, rows[0].id, input.caseIds);
      return detail(tx, projectId, rows[0].id);
    });
  }

  update(projectId: number, runId: string, input: TestRunUpdate) {
    return this.db.transaction(async (tx) => {
      await lockRun(tx, projectId, runId, input.closed === false);
      if (input.closed || input.caseIds) {
        const active = await tx.execute(sql`SELECT 1 FROM testruns WHERE tms_run_id = ${runId}
          AND status IN ('CREATED','PROCESSING') LIMIT 1`);
        if (active.rowCount) throw new ConflictException("Wait for active launches to finish or cancel them first");
      }
      if (input.caseIds) await setCases(tx, projectId, runId, input.caseIds);
      await tx.execute(sql`UPDATE tms_runs SET name = coalesce(${input.name ?? null}, name),
        description = coalesce(${input.description ?? null}, description),
        closed = coalesce(${input.closed ?? null}, closed), updated_at = clock_timestamp() WHERE id = ${runId}`);
      return detail(tx, projectId, runId);
    });
  }

  record(projectId: number, runId: string, caseId: string, author: string, input: TestRunResultWrite) {
    return this.db.transaction(async (tx) => {
      await lockRun(tx, projectId, runId);
      const event = await tx.execute(sql`INSERT INTO tms_run_events(run_id, case_id, status, comment, author)
        SELECT run_id, case_id, ${input.status}, ${input.comment}, ${author}
        FROM tms_run_cases WHERE run_id = ${runId} AND case_id = ${caseId}`);
      if (!event.rowCount) throw new NotFoundException("Test case is not in this run");
      await tx.execute(sql`UPDATE tms_runs SET updated_at = clock_timestamp() WHERE id = ${runId}`);
      return detail(tx, projectId, runId);
    });
  }

  attach(projectId: number, runId: string, launchId: string) {
    return this.db.transaction(async (tx) => {
      await lockRun(tx, projectId, runId);
      const [launch] = await tx.select().from(testruns)
        .where(and(eq(testruns.projectId, projectId), eq(testruns.id, launchId))).for("update");
      if (!launch) throw new NotFoundException("Launch not found");
      if (launch.tmsRunId && launch.tmsRunId !== runId) throw new ConflictException("Launch already linked to another test run");
      if (!launch.tmsRunId) {
        await tx.update(testruns).set({ tmsRunId: runId }).where(eq(testruns.id, launchId));
        if (launch.status !== "CREATED" && launch.status !== "PROCESSING") {
          const events = await tx.execute(sql`SELECT 1 FROM tms_run_events
            WHERE run_id = ${runId} AND launch_id = ${launchId} AND result_id IS NOT NULL LIMIT 1`);
          if (!events.rowCount) throw new ConflictException("No completed results match the cases in this test run");
        }
        await tx.execute(sql`UPDATE tms_runs SET updated_at = clock_timestamp() WHERE id = ${runId}`);
      }
      return detail(tx, projectId, runId);
    });
  }

  async remove(projectId: number, runId: string) {
    const deleted = await this.db.execute(sql`DELETE FROM tms_runs WHERE project_id = ${projectId} AND id = ${runId}`);
    if (!deleted.rowCount) throw new NotFoundException("Test run not found");
    return { deleted: true };
  }
}
