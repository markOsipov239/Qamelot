import { randomUUID } from "node:crypto";

import {
  claimBatchCount,
  claimLeaseMs,
  defaultExpectedDurationMs,
  duplicateRunnerTestNames,
  isFinalTestResultStatus,
  normalizeTestcaseKey,
  normalizeQaResolution,
  normalizeStepDurationMs,
  shortTestName,
  testResultCountsAsFail,
  testResultCountsAsSuccess,
  type QaResolution,
  type RunnerClaim,
  type RunnerClaimWrite,
  type RunnerEndWrite,
  type RunnerResultWrite,
  type RunnerStartWrite,
  type TestHistory,
  type TestHistoryQuery,
  groupRunnerThreads,
  resultMatchesBlockedQuery,
  type TestResult,
  type TestResultDetail,
  type TestResultFacets,
  type TestResultListQuery,
  type TestResultRetry,
  type TestResultStatus,
  type TestResultStep,
  type ProjectAutoTestExportField,
  type TestStats,
  type TestStatsQuery,
  type Testrun,
  type TestrunTimeline,
} from "@qamelot/contracts";
import { and, asc, desc, eq, or } from "drizzle-orm";
import type { Pool } from "pg";

import type { AppDatabase } from "../db/database.js";
import {
  testResultAttachments,
  testResultComments,
  testResultRetries,
  testResults,
  testcases,
  projects,
  testruns,
} from "../db/schema.js";
import { BlockedTestsStore } from "../blocked-tests/blocked-tests.store.js";
import type { ObjectStore } from "../objects/s3.js";
import { TestrunsStore } from "../testruns/testruns.store.js";
import { historyAfterStatusWrite, historyAfterStepsWrite, visibleRetryHistory } from "./retryHistory.js";
import { indexAndSortStatsRows } from "./statsSort.js";
import { meanTestSuccessRate } from "./statsSummary.js";
import { testcaseExportPatch } from "./testcase-export.js";

type ResultRow = typeof testResults.$inferSelect;

export class ResultsStore {
  constructor(
    private readonly db: AppDatabase,
    private readonly pool: Pool,
    private readonly testrunsStore: TestrunsStore,
    private readonly objects: ObjectStore,
    private readonly blockedTestsStore: BlockedTestsStore,
  ) {}

  async start(projectId: number, input: RunnerStartWrite): Promise<Testrun> {
    const now = new Date();
    let run = input.testRunId ? await this.testrunsStore.get(projectId, input.testRunId) : null;
    if (input.testRunId && !run) {
      throw new Error("Testrun not found");
    }
    if (!run) {
      run = await this.testrunsStore.create({
        projectId,
        branch: input.branch,
        params: input.params,
        formParams: [],
      });
    }
    const runners = mergeRunner(run.runners, input.runner, input.threads);
    await this.db
      .update(testruns)
      .set({
        status: "PROCESSING",
        branch: input.branch || run.branch,
        commit: input.commit || run.commit,
        environment: input.environment || run.environment,
        retries: input.retries || run.retries,
        parallelThreads: input.parallelThreads || run.parallelThreads,
        tags: input.tags.length > 0 ? input.tags : run.tags,
        runners,
        startedAt: run.startedAt ? new Date(run.startedAt) : now,
        cicdJobId: input.cicdJobId || undefined,
      })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, run.id)));

    const existing = await this.db
      .select({ id: testResults.id })
      .from(testResults)
      .where(eq(testResults.testRunId, run.id))
      .limit(1);
    if (!existing[0]) {
      const duplicates = duplicateRunnerTestNames(input.testList.map((item) => item.fullName));
      if (duplicates.length > 0) {
        throw new Error(`Duplicate test names: ${duplicates.join(", ")}`);
      }
      for (const item of input.testList) {
        const expected = await this.expectedDuration(projectId, item.fullName);
        const testcaseId = normalizeTestcaseKey(item.testId);
        const title = item.title || shortTestName(item.fullName);
        await this.db.insert(testResults).values({
          id: randomUUID(),
          projectId,
          testRunId: run.id,
          testcaseId,
          caseId: await this.resolveCaseId(projectId, testcaseId, title),
          fullName: item.fullName,
          shortName: shortTestName(item.fullName),
          title,
          status: "WAITING",
          expectedDurationMs: expected,
          tags: [],
        });
      }
      await this.recount(projectId, run.id);
    }
    const started = await this.testrunsStore.get(projectId, run.id);
    if (!started) {
      throw new Error("Could not start the testrun");
    }
    return started;
  }

  async claim(projectId: number, testRunId: string, input: RunnerClaimWrite): Promise<RunnerClaim> {
    await this.releaseExpired(testRunId);
    const remaining = await this.pool.query<{
      id: string;
      expected_duration_ms: number;
    }>(
      `SELECT id, expected_duration_ms
         FROM test_results
        WHERE test_run_id = $1 AND project_id = $2 AND status = 'WAITING'
        ORDER BY expected_duration_ms DESC, full_name ASC`,
      [testRunId, projectId],
    );
    const remainingDurationMs = remaining.rows.reduce((sum, row) => sum + row.expected_duration_ms, 0);
    const run = await this.testrunsStore.get(projectId, testRunId);
    const activeThreads = Math.max(
      1,
      (run?.runners ?? []).filter((runner) => !runner.finished).reduce((sum, runner) => sum + Math.max(1, runner.threads.length), 0),
    );
    const take = claimBatchCount({
      requested: input.maxTests,
      remainingCount: remaining.rows.length,
      remainingDurationMs,
      activeThreads,
      nextDurationMs: remaining.rows[0]?.expected_duration_ms ?? defaultExpectedDurationMs,
    });
    if (take <= 0) {
      return { tests: [], leaseUntil: null };
    }
    const leaseUntil = new Date(Date.now() + claimLeaseMs);
    const claimed = await this.pool.query<{
      id: string;
      testcase_id: string;
      title: string;
      full_name: string;
      attempts: number;
    }>(
      `WITH picked AS (
         SELECT id
           FROM test_results
          WHERE test_run_id = $1 AND project_id = $2 AND status = 'WAITING'
          ORDER BY expected_duration_ms DESC, full_name ASC
          FOR UPDATE SKIP LOCKED
          LIMIT $3
       )
       UPDATE test_results AS result
          SET status = 'PROCESSING',
              runner = $4,
              thread = $5,
              lease_until = $6,
              started_at = COALESCE(result.started_at, now()),
              attempts = result.attempts + 1
         FROM picked
        WHERE result.id = picked.id
        RETURNING result.id, result.testcase_id, result.title, result.full_name, result.attempts`,
      [testRunId, projectId, take, input.runner, input.thread, leaseUntil.toISOString()],
    );
    for (const row of claimed.rows) {
      await this.upsertRetry(row.id, row.attempts, {
        status: "PROCESSING",
        runner: input.runner,
        thread: input.thread,
        startedAt: new Date(),
      });
    }
    return {
      tests: claimed.rows.map((row) => ({
        resultId: row.id,
        testId: row.testcase_id,
        title: row.title,
        fullName: row.full_name,
        attempt: row.attempts,
      })),
      leaseUntil: claimed.rows.length > 0 ? leaseUntil.toISOString() : null,
    };
  }

  async submit(projectId: number, testRunId: string, input: RunnerResultWrite): Promise<TestResult> {
    const row = await this.findResult(projectId, testRunId, input.resultId, input.fullName);
    if (!row) {
      throw new Error("Test result not found");
    }
    const now = new Date();
    const attempt = input.attempt || Math.max(1, row.attempts);
    const done = input.done !== false && input.status !== "PROCESSING";
    const nextStatus: TestResultStatus = done ? input.status : "PROCESSING";
    const startedAt = input.durationMs > 0 ? new Date(now.getTime() - input.durationMs) : now;
    await this.upsertRetry(row.id, attempt, {
      status: input.status,
      durationMs: input.durationMs,
      message: input.message,
      runner: input.runner || row.runner,
      thread: input.thread || row.thread,
      startedAt,
      endedAt: done ? now : null,
    });
    await this.db
      .update(testResults)
      .set({
        status: nextStatus,
        attempts: Math.max(row.attempts, attempt),
        durationMs: input.durationMs,
        message: input.message,
        runner: input.runner || row.runner,
        thread: input.thread || row.thread,
        tags: input.tags.length > 0 ? input.tags : parseTags(row.tags),
        testcaseExportedAt: nextStatus === "SUCCESS" ? row.testcaseExportedAt : null,
        testcaseId: normalizeTestcaseKey(input.testcaseId || row.testcaseId),
        caseId: await this.resolveCaseId(
          projectId,
          normalizeTestcaseKey(input.testcaseId || row.testcaseId),
          row.title,
        ),
        leaseUntil: done ? null : new Date(Date.now() + claimLeaseMs),
        startedAt,
        endedAt: done ? now : null,
      })
      .where(eq(testResults.id, row.id));
    const [savedRow] = await this.db.select().from(testResults).where(eq(testResults.id, row.id)).limit(1);
    if (savedRow) await this.autoExportIfEnabled(savedRow, attempt);
    await this.recount(projectId, testRunId);
    const updated = await this.get(projectId, testRunId, row.id);
    if (!updated) {
      throw new Error("Could not save the test result");
    }
    return updated;
  }

  async saveSteps(
    projectId: number,
    testRunId: string,
    fullName: string,
    attempt: number,
    steps: unknown,
    resultId?: string,
  ): Promise<void> {
    const row = await this.findResult(projectId, testRunId, resultId, fullName);
    if (!row) {
      throw new Error("Test result not found");
    }
    await this.saveRetrySteps(row.id, attempt, parseSteps(steps));
    const [updated] = await this.db.select().from(testResults).where(eq(testResults.id, row.id)).limit(1);
    if (updated) await this.autoExportIfEnabled(updated, attempt);
  }

  async saveAttachment(input: {
    projectId: number;
    testRunId: string;
    fullName: string;
    resultId?: string;
    attempt: number;
    kind: "log" | "text" | "image";
    fileName: string;
    contentType: string;
    body: Buffer;
  }): Promise<{ id: string; fileName: string; kind: string }> {
    const row = await this.findResult(input.projectId, input.testRunId, input.resultId, input.fullName);
    if (!row) {
      throw new Error("Test result not found");
    }
    const id = randomUUID();
    const objectKey = `projects/${input.projectId}/runs/${input.testRunId}/${row.id}/${input.attempt}/${id}`;
    await this.db.transaction(async (tx) => {
      // The FK holds the result until the upload commits. A concurrent delete
      // either wins before PUT or cascades through the new attachment.
      await tx.insert(testResultAttachments).values({
        id,
        resultId: row.id,
        attempt: input.attempt,
        kind: input.kind,
        fileName: input.fileName,
        contentType: input.contentType,
        size: input.body.length,
        objectKey,
      });
      if (this.objects.enabled()) {
        await this.objects.put(objectKey, input.body, input.contentType);
      }
    });
    return { id, fileName: input.fileName, kind: input.kind };
  }

  async readAttachment(projectId: number, attachmentId: string): Promise<{ body: Buffer; contentType: string; fileName: string } | null> {
    const rows = await this.db
      .select({
        attachment: testResultAttachments,
        projectId: testResults.projectId,
      })
      .from(testResultAttachments)
      .innerJoin(testResults, eq(testResultAttachments.resultId, testResults.id))
      .where(eq(testResultAttachments.id, attachmentId))
      .limit(1);
    const row = rows[0];
    if (!row || row.projectId !== projectId) {
      return null;
    }
    if (!this.objects.enabled()) {
      return { body: Buffer.alloc(0), contentType: row.attachment.contentType, fileName: row.attachment.fileName };
    }
    const stored = await this.objects.get(row.attachment.objectKey);
    if (!stored) {
      return null;
    }
    return { body: stored.body, contentType: stored.contentType, fileName: row.attachment.fileName };
  }

  async endRunner(projectId: number, testRunId: string, input: RunnerEndWrite): Promise<Testrun> {
    const run = await this.testrunsStore.get(projectId, testRunId);
    if (!run) {
      throw new Error("Testrun not found");
    }
    const runners = run.runners.map((runner) =>
      runner.name === input.runner ? { ...runner, finished: true, withError: input.hasError } : runner,
    );
    const allFinished = runners.length > 0 && runners.every((runner) => runner.finished);
    const endedAt = allFinished ? new Date() : null;
    const startedAt = run.startedAt ? new Date(run.startedAt) : new Date();
    await this.db
      .update(testruns)
      .set({
        runners,
        status: allFinished ? (runners.some((runner) => runner.withError) ? "ERROR" : "FINISHED") : run.status,
        endedAt,
        durationMs: endedAt ? Math.max(0, endedAt.getTime() - startedAt.getTime()) : run.durationMs,
      })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, testRunId)));
    await this.recount(projectId, testRunId);
    const updated = await this.testrunsStore.get(projectId, testRunId);
    if (!updated) {
      throw new Error("Testrun not found");
    }
    return updated;
  }

  async list(projectId: number, testRunId: string, query: TestResultListQuery): Promise<{ results: TestResult[]; total: number; hasMore: boolean }> {
    const rows = await this.db
      .select()
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId)))
      .orderBy(asc(testResults.fullName), asc(testResults.id));
    const blockedTests = query.blocked ? await this.blockedTestsStore.list(projectId) : [];
    const filtered = rows
      .map(toResult)
      .filter((result) => matchesResult(result, query) && resultMatchesBlockedQuery(blockedTests, result, query.blocked));
    return {
      results: filtered.slice(query.skip, query.skip + query.limit),
      total: filtered.length,
      hasMore: query.skip + query.limit < filtered.length,
    };
  }

  async facets(projectId: number, testRunId: string): Promise<TestResultFacets> {
    const rows = await this.db
      .select({ runner: testResults.runner, thread: testResults.thread })
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId)));
    return { runners: groupRunnerThreads(rows) };
  }

  async get(projectId: number, testRunId: string, resultId: string): Promise<TestResult | null> {
    const rows = await this.db
      .select()
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId), eq(testResults.id, resultId)))
      .limit(1);
    return rows[0] ? toResult(rows[0]) : null;
  }

  async detail(projectId: number, testRunId: string, resultId: string): Promise<TestResultDetail | null> {
    const result = await this.get(projectId, testRunId, resultId);
    if (!result) {
      return null;
    }
    const retries = await this.db
      .select()
      .from(testResultRetries)
      .where(eq(testResultRetries.resultId, resultId))
      .orderBy(desc(testResultRetries.attempt));
    const attachments = await this.db
      .select()
      .from(testResultAttachments)
      .where(eq(testResultAttachments.resultId, resultId));
    const comments = await this.db
      .select()
      .from(testResultComments)
      .where(eq(testResultComments.resultId, resultId))
      .orderBy(asc(testResultComments.createdAt));
    return {
      ...result,
      retries: retries.map((retry) => toRetry(retry, attachments.filter((item) => item.attempt === retry.attempt))),
      comments: comments.map((comment) => ({
        id: comment.id,
        authorId: comment.authorId,
        authorName: comment.authorName,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      })),
    };
  }

  async exportToTestcase(
    projectId: number,
    testRunId: string,
    resultId: string,
    attempt: number,
    fields: readonly ProjectAutoTestExportField[],
  ): Promise<string | null> {
    const row = await this.findResult(projectId, testRunId, resultId, "");
    if (!row?.caseId) return null;
    const retries = await this.db.select().from(testResultRetries)
      .where(and(eq(testResultRetries.resultId, row.id), eq(testResultRetries.attempt, attempt))).limit(1);
    const retry = retries[0];
    if (!retry) return null;
    const patch = testcaseExportPatch(toResult(row), parseSteps(retry.steps), fields);
    if (Object.keys(patch).length === 0) return null;
    const updated = await this.db.update(testcases).set({ ...patch, updatedAt: new Date() }).where(and(
      eq(testcases.projectId, projectId), eq(testcases.id, row.caseId),
    )).returning({ id: testcases.id });
    if (!updated.length) return null;
    const exportedAt = new Date();
    await this.db.update(testResults).set({ testcaseExportedAt: exportedAt })
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId), eq(testResults.id, resultId)));
    return exportedAt.toISOString();
  }

  private async autoExportIfEnabled(row: ResultRow, attempt: number): Promise<void> {
    if (row.status !== "SUCCESS" || !row.caseId) return;
    const [project] = await this.db.select({ enabled: projects.autoTestExportEnabled, fields: projects.autoTestExportFields })
      .from(projects).where(eq(projects.id, row.projectId)).limit(1);
    if (!project?.enabled) return;
    await this.exportToTestcase(row.projectId, row.testRunId, row.id, attempt,
      project.fields as ProjectAutoTestExportField[]);
  }

  async review(projectId: number, testRunId: string, resultId: string, resolution: QaResolution): Promise<TestResult | null> {
    const current = await this.get(projectId, testRunId, resultId);
    if (!current) {
      return null;
    }
    await this.db
      .update(testResults)
      .set({ resolution, reviewed: resolution !== "Unreviewed" })
      .where(eq(testResults.id, resultId));
    return this.get(projectId, testRunId, resultId);
  }

  async addComment(
    projectId: number,
    testRunId: string,
    resultId: string,
    author: { id: string; name: string },
    body: string,
  ): Promise<TestResultDetail | null> {
    const current = await this.get(projectId, testRunId, resultId);
    if (!current) {
      return null;
    }
    await this.db.insert(testResultComments).values({
      id: randomUUID(),
      resultId,
      authorId: author.id,
      authorName: author.name,
      body,
    });
    return this.detail(projectId, testRunId, resultId);
  }

  async timeline(projectId: number, testRunId: string): Promise<TestrunTimeline> {
    const run = await this.testrunsStore.get(projectId, testRunId);
    const retries = await this.pool.query<{
      result_id: string;
      full_name: string;
      testcase_id: string;
      status: string;
      attempt: number;
      runner: string;
      thread: string;
      started_at: Date | null;
      ended_at: Date | null;
      duration_ms: number | null;
    }>(
      `SELECT retry.result_id, result.full_name, result.testcase_id, retry.status, retry.attempt,
              retry.runner, retry.thread, retry.started_at, retry.ended_at, retry.duration_ms
         FROM test_result_retries retry
         JOIN test_results result ON result.id = retry.result_id
        WHERE result.project_id = $1 AND result.test_run_id = $2
          AND retry.started_at IS NOT NULL
        ORDER BY retry.started_at ASC`,
      [projectId, testRunId],
    );
    const groups = new Map<string, TestrunTimeline["threads"][number]>();
    for (const row of retries.rows) {
      const key = `${row.runner}::${row.thread}`;
      const startedAt = row.started_at?.toISOString() ?? new Date().toISOString();
      const endedAt = row.ended_at?.toISOString() ?? startedAt;
      const thread = groups.get(key) ?? {
        runner: row.runner,
        thread: row.thread,
        startedAt,
        endedAt,
        attempts: [],
      };
      thread.attempts.push({
        resultId: row.result_id,
        fullName: row.full_name,
        testcaseId: row.testcase_id,
        status: row.status,
        attempt: row.attempt,
        startedAt,
        endedAt,
        durationMs: row.duration_ms ?? 0,
      });
      thread.startedAt = thread.startedAt && thread.startedAt < startedAt ? thread.startedAt : startedAt;
      thread.endedAt = thread.endedAt && thread.endedAt > endedAt ? thread.endedAt : endedAt;
      groups.set(key, thread);
    }
    return {
      startedAt: run?.startedAt ?? null,
      endedAt: run?.endedAt ?? null,
      threads: [...groups.values()],
    };
  }

  async stats(projectId: number, query: TestStatsQuery): Promise<TestStats> {
    const rows = await this.pool.query<{
      full_name: string;
      testcase_id: string;
      status: string;
      attempts: number;
      duration_ms: number | null;
      test_run_id: string;
      ended_at: Date | null;
      branch: string;
      environment: string;
      tags: unknown;
    }>(
      `SELECT result.full_name, result.testcase_id, result.status, result.attempts, result.duration_ms,
              result.test_run_id, result.ended_at, run.branch, run.environment, result.tags
         FROM test_results result
         JOIN testruns run ON run.id = result.test_run_id
        WHERE result.project_id = $1
          AND run.status IN ('FINISHED', 'ERROR', 'CANCELED')
          AND result.status IN ('SUCCESS', 'FAILURE', 'SKIPPED')
          AND ($2::timestamptz IS NULL OR COALESCE(run.started_at, run.created_at) >= $2::timestamptz)
          AND ($3::timestamptz IS NULL OR COALESCE(run.started_at, run.created_at) < $3::timestamptz)
        ORDER BY result.ended_at DESC NULLS LAST, result.id DESC`,
      [projectId, query.from ?? null, query.to ?? null],
    );
    const filtered = rows.rows.filter((row) => {
      if (query.branch && row.branch !== query.branch) return false;
      if (query.environment && row.environment !== query.environment) return false;
      if (query.search && !row.full_name.toLowerCase().includes(query.search.toLowerCase()) && row.testcase_id !== query.search) {
        return false;
      }
      if (query.tag && !parseTags(row.tags).includes(query.tag)) return false;
      return true;
    });
    const byName = new Map<string, typeof filtered>();
    for (const row of filtered) {
      const list = byName.get(row.full_name) ?? [];
      if (list.length < query.takeLast) {
        list.push(row);
      }
      byName.set(row.full_name, list);
    }
    const statsRows = [...byName.entries()].map(([fullName, items]) => {
      const success = items.filter((item) => item.status === "SUCCESS" || item.status === "SKIPPED").length;
      const last = items[0]!;
      const lastSuccess = items.find((item) => item.status === "SUCCESS" || item.status === "SKIPPED");
      return {
        fullName,
        shortName: shortTestName(fullName),
        testcaseId: last.testcase_id,
        avgAttempts: average(items.map((item) => item.attempts)),
        avgDurationMs: average(items.map((item) => item.duration_ms ?? 0)),
        successRate: items.length === 0 ? 0 : success / items.length,
        successRuns: success,
        lastStatus: last.status,
        lastRunId: last.test_run_id,
        lastSuccessRunId: lastSuccess?.test_run_id ?? null,
        lastRunAt: last.ended_at ? last.ended_at.toISOString() : null,
        lastSuccessAt: lastSuccess?.ended_at ? lastSuccess.ended_at.toISOString() : null,
        runs: items.length,
      };
    });
    const page = indexAndSortStatsRows(statsRows, query).slice(query.skip, query.skip + query.limit);
    return {
      uniqueTests: statsRows.length,
      successRate: meanTestSuccessRate(statsRows),
      avgDurationMs: average(filtered.map((row) => row.duration_ms ?? 0)),
      avgAttempts: average(filtered.map((row) => row.attempts)),
      rows: page,
      hasMore: query.skip + query.limit < statsRows.length,
    };
  }

  async history(projectId: number, testId: string, query: TestHistoryQuery): Promise<TestHistory | null> {
    const identity = await this.pool.query<{ full_name: string; testcase_id: string }>(
      `SELECT full_name, testcase_id FROM test_results
        WHERE project_id = $1 AND (full_name = $2 OR testcase_id = $2)
        ORDER BY (full_name = $2) DESC, ended_at DESC NULLS LAST, id DESC LIMIT 1`, [projectId, testId],
    );
    const test = identity.rows[0];
    if (!test) return null;
    const matching = `FROM test_results result JOIN testruns run ON run.id = result.test_run_id
      WHERE result.project_id = $1 AND result.full_name = $2
        AND run.status IN ('FINISHED', 'ERROR', 'CANCELED')
        AND result.status IN ('SUCCESS', 'FAILURE', 'SKIPPED')`;
    const filtered = `${matching}
      AND ($3 = '' OR run.branch = $3) AND ($4 = '' OR run.environment = $4)
      AND ($5::timestamptz IS NULL OR COALESCE(run.started_at, run.created_at) >= $5::timestamptz)
      AND ($6::timestamptz IS NULL OR COALESCE(run.started_at, run.created_at) < $6::timestamptz)`;
    const params = [projectId, test.full_name, query.branch, query.environment, query.from ?? null, query.to ?? null];
    const [rows, summary, facets] = await Promise.all([
      this.pool.query<{
      test_run_id: string;
      id: string;
      status: string;
      attempts: number;
      duration_ms: number | null;
      message: string;
      ended_at: Date | null;
      branch: string;
      environment: string;
      }>(`SELECT result.test_run_id, result.id, result.status, result.attempts, result.duration_ms, result.message,
                result.ended_at, run.branch, run.environment ${filtered}
          ORDER BY result.ended_at DESC NULLS LAST, result.id DESC LIMIT $7 OFFSET $8`, [...params, query.limit + 1, query.skip]),
      this.pool.query<{ runs: number; success_rate: number; avg_attempts: number; avg_duration: number; last_run: Date | null; last_success: Date | null }>(
        `SELECT count(*)::int AS runs,
          COALESCE(avg(CASE WHEN result.status IN ('SUCCESS', 'SKIPPED') THEN 1.0 ELSE 0.0 END), 0)::float8 AS success_rate,
          COALESCE(avg(result.attempts), 0)::float8 AS avg_attempts,
          COALESCE(avg(COALESCE(result.duration_ms, 0)), 0)::float8 AS avg_duration,
          max(result.ended_at) AS last_run,
          max(result.ended_at) FILTER (WHERE result.status IN ('SUCCESS', 'SKIPPED')) AS last_success ${filtered}`, params),
      this.pool.query<{ branch: string; environment: string }>(`SELECT DISTINCT run.branch, run.environment ${matching}`, [projectId, test.full_name]),
    ]);
    const totals = summary.rows[0]!;
    return {
      fullName: test.full_name,
      testcaseId: test.testcase_id,
      summary: {
        runs: totals.runs, successRate: totals.success_rate, avgAttempts: totals.avg_attempts, avgDurationMs: totals.avg_duration,
        lastRunAt: totals.last_run?.toISOString() ?? null, lastSuccessAt: totals.last_success?.toISOString() ?? null,
      },
      branches: [...new Set(facets.rows.map((row) => row.branch).filter(Boolean))].sort(),
      environments: [...new Set(facets.rows.map((row) => row.environment).filter(Boolean))].sort(),
      hasMore: rows.rows.length > query.limit,
      items: rows.rows.slice(0, query.limit).map((row) => ({
        testRunId: row.test_run_id,
        resultId: row.id,
        status: row.status,
        attempts: row.attempts,
        durationMs: row.duration_ms,
        message: row.message,
        endedAt: row.ended_at ? row.ended_at.toISOString() : null,
        branch: row.branch,
        environment: row.environment,
      })),
    };
  }

  private async expectedDuration(projectId: number, fullName: string): Promise<number> {
    const rows = await this.db
      .select({ durationMs: testResults.durationMs })
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.fullName, fullName)))
      .orderBy(desc(testResults.endedAt))
      .limit(1);
    return rows[0]?.durationMs && rows[0].durationMs > 0 ? rows[0].durationMs : defaultExpectedDurationMs;
  }

  private async releaseExpired(testRunId: string): Promise<void> {
    await this.pool.query(
      `UPDATE test_results
          SET status = 'WAITING', runner = '', thread = '', lease_until = NULL
        WHERE test_run_id = $1 AND status = 'PROCESSING' AND lease_until IS NOT NULL AND lease_until < now()`,
      [testRunId],
    );
  }

  private async findResult(projectId: number, testRunId: string, resultId: string | undefined, fullName: string): Promise<ResultRow | null> {
    if (resultId) {
      const rows = await this.db
        .select()
        .from(testResults)
        .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId), eq(testResults.id, resultId)))
        .limit(1);
      return rows[0] ?? null;
    }
    const rows = await this.db
      .select()
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId), eq(testResults.fullName, fullName)))
      .limit(1);
    return rows[0] ?? null;
  }

  private async upsertRetry(
    resultId: string,
    attempt: number,
    patch: {
      status?: TestResultStatus | "SUCCESS" | "FAILURE" | "SKIPPED" | "PROCESSING";
      durationMs?: number;
      message?: string;
      runner?: string;
      thread?: string;
      startedAt?: Date;
      endedAt?: Date | null;
    },
  ): Promise<void> {
    const existing = await this.db
      .select()
      .from(testResultRetries)
      .where(and(eq(testResultRetries.resultId, resultId), eq(testResultRetries.attempt, attempt)))
      .limit(1);
    const historyItem = {
      at: new Date().toISOString(),
      status: asResultStatus(String(patch.status ?? existing[0]?.status ?? "PROCESSING")),
      durationMs: patch.durationMs ?? existing[0]?.durationMs ?? null,
      message: patch.message ?? existing[0]?.message ?? "",
      runner: patch.runner ?? existing[0]?.runner ?? "",
      thread: patch.thread ?? existing[0]?.thread ?? "",
    };
    const previousHistory = Array.isArray(existing[0]?.history) ? parseHistory(existing[0].history) : null;
    const history = historyAfterStatusWrite(previousHistory, historyItem);
    if (!existing[0]) {
      await this.db.insert(testResultRetries).values({
        id: randomUUID(),
        resultId,
        attempt,
        status: String(historyItem.status),
        durationMs: patch.durationMs ?? null,
        message: patch.message ?? "",
        runner: patch.runner ?? "",
        thread: patch.thread ?? "",
        history,
        steps: [],
        startedAt: patch.startedAt ?? new Date(),
        endedAt: patch.endedAt ?? null,
      });
    } else {
      await this.db
        .update(testResultRetries)
        .set({
          status: patch.status ?? existing[0].status,
          durationMs: patch.durationMs ?? existing[0].durationMs,
          message: patch.message ?? existing[0].message,
          runner: patch.runner ?? existing[0].runner,
          thread: patch.thread ?? existing[0].thread,
          history,
          startedAt: patch.startedAt ?? existing[0].startedAt,
          endedAt: patch.endedAt === undefined ? existing[0].endedAt : patch.endedAt,
        })
        .where(eq(testResultRetries.id, existing[0].id));
    }
    const [result] = await this.db.select().from(testResults).where(eq(testResults.id, resultId)).limit(1);
    if (result) await this.autoExportIfEnabled(result, attempt);
  }

  private async saveRetrySteps(resultId: string, attempt: number, steps: TestResultStep[]): Promise<void> {
    const existing = await this.db
      .select()
      .from(testResultRetries)
      .where(and(eq(testResultRetries.resultId, resultId), eq(testResultRetries.attempt, attempt)))
      .limit(1);
    if (!existing[0]) {
      await this.db.insert(testResultRetries).values({
        id: randomUUID(),
        resultId,
        attempt,
        status: "PROCESSING",
        durationMs: null,
        message: "",
        runner: "",
        thread: "",
        history: historyAfterStepsWrite(null),
        steps,
        startedAt: new Date(),
        endedAt: null,
      });
      return;
    }
    await this.db.update(testResultRetries).set({ steps }).where(eq(testResultRetries.id, existing[0].id));
  }

  private async resolveCaseId(projectId: number, testcaseId: string, title: string): Promise<string | null> {
    const key = normalizeTestcaseKey(testcaseId);
    if (!key) {
      return null;
    }
    const existing = await this.db
      .select({ id: testcases.id })
      .from(testcases)
      .where(and(eq(testcases.projectId, projectId), or(
        eq(testcases.caseKey, key), eq(testcases.externalId, key), eq(testcases.runnerTestId, key),
      )))
      .limit(1);
    if (existing[0]) {
      return existing[0].id;
    }
    const now = new Date();
    const id = randomUUID();
    try {
      await this.db.insert(testcases).values({
        id,
        projectId,
        caseKey: key,
        title: title || key,
        description: "",
        team: "",
        source: "qamelot",
        externalUrl: "",
        externalId: "",
        runnerTestId: key,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    } catch {
      const created = await this.db
        .select({ id: testcases.id })
        .from(testcases)
        .where(and(eq(testcases.projectId, projectId), eq(testcases.caseKey, key)))
        .limit(1);
      return created[0]?.id ?? null;
    }
  }

  private async recount(projectId: number, testRunId: string): Promise<void> {
    const rows = await this.db
      .select({ status: testResults.status })
      .from(testResults)
      .where(and(eq(testResults.projectId, projectId), eq(testResults.testRunId, testRunId)));
    const testsCount = rows.length;
    const successCount = rows.filter((row) => testResultCountsAsSuccess(row.status as TestResultStatus)).length;
    const failsCount = rows.filter((row) => testResultCountsAsFail(row.status as TestResultStatus)).length;
    await this.db
      .update(testruns)
      .set({ testsCount, successCount, failsCount })
      .where(and(eq(testruns.projectId, projectId), eq(testruns.id, testRunId)));
  }
}

function mergeRunner(runners: Testrun["runners"], name: string, threads: string[]): Testrun["runners"] {
  const current = runners.filter((runner) => runner.name !== name);
  return [...current, { name, threads, finished: false, withError: false }];
}

function toResult(row: ResultRow): TestResult {
  return {
    id: row.id,
    projectId: row.projectId,
    testRunId: row.testRunId,
    testcaseId: row.testcaseId,
    caseId: row.caseId,
    fullName: row.fullName,
    shortName: row.shortName,
    title: row.title,
    status: asResultStatus(row.status),
    attempts: row.attempts,
    durationMs: row.durationMs,
    expectedDurationMs: row.expectedDurationMs,
    message: row.message,
    runner: row.runner,
    thread: row.thread,
    tags: parseTags(row.tags),
    reviewed: row.reviewed,
    resolution: asResolution(row.resolution),
    testcaseExportedAt: row.testcaseExportedAt?.toISOString() ?? null,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
  };
}

function toRetry(
  row: typeof testResultRetries.$inferSelect,
  attachments: (typeof testResultAttachments.$inferSelect)[],
): TestResultRetry {
  return {
    attempt: row.attempt,
    status: asResultStatus(row.status),
    durationMs: row.durationMs,
    message: row.message,
    runner: row.runner,
    thread: row.thread,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    history: visibleRetryHistory(parseHistory(row.history)),
    steps: parseSteps(row.steps),
    attachments: attachments.map((item) => ({
      id: item.id,
      kind: item.kind === "image" || item.kind === "text" || item.kind === "log" ? item.kind : "text",
      fileName: item.fileName,
      contentType: item.contentType,
      size: item.size,
    })),
  };
}

function matchesResult(result: TestResult, query: TestResultListQuery): boolean {
  if (query.statuses.length > 0 && !query.statuses.includes(result.status)) return false;
  if (query.runner && result.runner !== query.runner) return false;
  if (query.thread && result.thread !== query.thread) return false;
  if (query.tag && !result.tags.includes(query.tag)) return false;
  if (query.resolutions.length > 0 && !query.resolutions.includes(result.resolution)) return false;
  if (query.resolutions.length === 0 && query.reviewed === "true" && !result.reviewed) return false;
  if (query.resolutions.length === 0 && query.reviewed === "false" && result.reviewed) return false;
  if (query.retried === "true" && result.attempts <= 1) return false;
  if (query.retried === "false" && result.attempts > 1) return false;
  if (query.search) {
    const needle = query.search.toLowerCase();
    if (!result.fullName.toLowerCase().includes(needle) && result.testcaseId.toLowerCase() !== needle && !result.title.toLowerCase().includes(needle)) {
      return false;
    }
  }
  return true;
}

function parseTags(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parseSteps(value: unknown): TestResultStep[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const step = item as { id?: unknown; name?: unknown; result?: unknown; duration?: unknown; durationMs?: unknown; steps?: unknown };
    return [
      {
        id: String(step.id ?? ""),
        name: String(step.name ?? ""),
        result: String(step.result ?? ""),
        durationMs: normalizeStepDurationMs(step.durationMs, step.duration),
        steps: parseSteps(step.steps),
      },
    ];
  });
}

function parseHistory(value: unknown): TestResultRetry["history"] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    return [
      {
        at: String(row.at ?? ""),
        status: asResultStatus(String(row.status ?? "PROCESSING")),
        durationMs: typeof row.durationMs === "number" ? row.durationMs : null,
        message: String(row.message ?? ""),
        runner: String(row.runner ?? ""),
        thread: String(row.thread ?? ""),
      },
    ];
  });
}

function asResultStatus(value: string): TestResultStatus {
  return value === "WAITING" || value === "PROCESSING" || value === "SUCCESS" || value === "FAILURE" || value === "SKIPPED"
    ? value
    : "FAILURE";
}

function asResolution(value: string): QaResolution {
  return normalizeQaResolution(value) ?? "Unreviewed";
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export { isFinalTestResultStatus };
