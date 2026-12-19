import { randomUUID } from "node:crypto";

import {
  blockedTestHasTask,
  blockedTestMatchesSearch,
  blockedTestSchema,
  formatBlockedTokens,
  parseBlockedTasks,
  parseBlockedTokens,
  shortTestName,
  trackerIssueKey,
  type BlockedTaskSummary,
  type BlockedTest,
  type BlockedTestEvent,
  type BlockedTestHistoryItem,
  type BlockedTestWrite,
} from "@qamelot/contracts";
import { and, asc, desc, eq } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { blockedTestEvents, blockedTests, projects } from "../db/schema.js";

export type BlockedTestAuthor = {
  id: string;
  name: string;
};

export class BlockedTestNameTakenError extends Error {
  constructor() {
    super("A blocked test with this full name already exists");
  }
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toBlockedTest(row: typeof blockedTests.$inferSelect): BlockedTest {
  return {
    id: row.id,
    projectId: row.projectId,
    fullName: row.fullName,
    shortName: row.shortName,
    testcaseId: row.testcaseId,
    tmsTask: row.tmsTask,
    comment: row.comment,
    branchFilter: row.branchFilter,
    team: row.team,
    allowTrialRuns: row.allowTrialRuns,
    blockDate: toIso(row.blockDate),
    commentAuthorId: row.commentAuthorId,
    commentAuthorName: row.commentAuthorName,
  };
}

function snapshot(value: unknown): BlockedTest | null {
  const parsed = blockedTestSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function normalizeWrite(input: BlockedTestWrite): BlockedTestWrite {
  return {
    ...input,
    tmsTask: formatBlockedTokens(parseBlockedTasks(input.tmsTask)),
    team: formatBlockedTokens(parseBlockedTokens(input.team)),
  };
}

function commentAuthor(comment: string, author: BlockedTestAuthor, previous?: BlockedTest): Pick<BlockedTest, "commentAuthorId" | "commentAuthorName"> {
  if (!comment) {
    return { commentAuthorId: "", commentAuthorName: "" };
  }
  if (previous && previous.comment === comment) {
    return { commentAuthorId: previous.commentAuthorId, commentAuthorName: previous.commentAuthorName };
  }
  return { commentAuthorId: author.id, commentAuthorName: author.name };
}

export class BlockedTestsStore {
  constructor(private readonly db: AppDatabase) {}

  async projectExists(projectId: number): Promise<boolean> {
    const rows = await this.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    return Boolean(rows[0]);
  }

  async list(projectId: number, skipTrials = false, q = "", task = ""): Promise<BlockedTest[]> {
    const rows = await this.db
      .select()
      .from(blockedTests)
      .where(eq(blockedTests.projectId, projectId))
      .orderBy(desc(blockedTests.blockDate), asc(blockedTests.fullName));
    const tests = rows.map(toBlockedTest).filter((test) => blockedTestMatchesSearch(test, q, task));
    return skipTrials ? tests.filter((test) => !test.allowTrialRuns) : tests;
  }

  async testsForTask(projectId: number, task: string): Promise<BlockedTest[]> {
    const key = trackerIssueKey(task);
    if (!key) {
      return [];
    }
    const rows = await this.db
      .select()
      .from(blockedTests)
      .where(eq(blockedTests.projectId, projectId))
      .orderBy(desc(blockedTests.blockDate), asc(blockedTests.fullName));
    return rows.map(toBlockedTest).filter((test) => blockedTestHasTask(test, key));
  }

  async taskSummary(projectId: number, task: string): Promise<BlockedTaskSummary> {
    const tests = await this.testsForTask(projectId, task);
    return {
      task: trackerIssueKey(task),
      count: tests.length,
      allowTrialRuns: tests.length > 0 && tests.every((test) => test.allowTrialRuns),
    };
  }

  async setTrialForTask(
    projectId: number,
    task: string,
    allowTrialRuns: boolean,
    author: BlockedTestAuthor,
  ): Promise<BlockedTaskSummary> {
    const tests = await this.testsForTask(projectId, task);
    for (const test of tests) {
      if (test.allowTrialRuns === allowTrialRuns) {
        continue;
      }
      await this.edit(projectId, test.id, { ...test, allowTrialRuns }, author);
    }
    return this.taskSummary(projectId, task);
  }

  async unblockTask(projectId: number, task: string, author: BlockedTestAuthor): Promise<BlockedTest[]> {
    const tests = await this.testsForTask(projectId, task);
    const removed: BlockedTest[] = [];
    for (const test of tests) {
      const current = await this.unblock(projectId, test.id, author);
      if (current) {
        removed.push(current);
      }
    }
    return removed;
  }

  async get(projectId: number, id: string): Promise<BlockedTest | null> {
    const rows = await this.db
      .select()
      .from(blockedTests)
      .where(and(eq(blockedTests.projectId, projectId), eq(blockedTests.id, id)))
      .limit(1);
    return rows[0] ? toBlockedTest(rows[0]) : null;
  }

  async block(projectId: number, input: BlockedTestWrite, author: BlockedTestAuthor): Promise<BlockedTest> {
    const existing = await this.db
      .select()
      .from(blockedTests)
      .where(and(eq(blockedTests.projectId, projectId), eq(blockedTests.fullName, input.fullName)))
      .limit(1);
    const now = new Date();
    const write = normalizeWrite(input);
    const shortName = shortTestName(write.fullName);
    const tmsTask = write.tmsTask;
    const previous = existing[0] ? toBlockedTest(existing[0]) : undefined;
    const authors = commentAuthor(write.comment, author, previous);
    if (existing[0]) {
      await this.db
        .update(blockedTests)
        .set({
          shortName,
          testcaseId: write.testcaseId,
          tmsTask,
          comment: write.comment,
          branchFilter: write.branchFilter,
          team: write.team,
          allowTrialRuns: write.allowTrialRuns,
          blockDate: now,
          commentAuthorId: authors.commentAuthorId,
          commentAuthorName: authors.commentAuthorName,
        })
        .where(eq(blockedTests.id, existing[0].id));
      const updated = await this.get(projectId, existing[0].id);
      if (!updated) {
        throw new Error("Could not block the test");
      }
      await this.addEvent(projectId, "block", updated, now, author);
      return updated;
    }
    const id = randomUUID();
    await this.db.insert(blockedTests).values({
      id,
      projectId,
      fullName: write.fullName,
      shortName,
      testcaseId: write.testcaseId,
      tmsTask,
      comment: write.comment,
      branchFilter: write.branchFilter,
      team: write.team,
      allowTrialRuns: write.allowTrialRuns,
      blockDate: now,
      commentAuthorId: authors.commentAuthorId,
      commentAuthorName: authors.commentAuthorName,
    });
    const created = await this.get(projectId, id);
    if (!created) {
      throw new Error("Could not block the test");
    }
    await this.addEvent(projectId, "block", created, now, author);
    return created;
  }

  async edit(projectId: number, id: string, input: BlockedTestWrite, author: BlockedTestAuthor): Promise<BlockedTest | null> {
    const current = await this.get(projectId, id);
    if (!current) {
      return null;
    }
    if (input.fullName !== current.fullName) {
      const taken = await this.db
        .select({ id: blockedTests.id })
        .from(blockedTests)
        .where(and(eq(blockedTests.projectId, projectId), eq(blockedTests.fullName, input.fullName)))
        .limit(1);
      if (taken[0]) {
        throw new BlockedTestNameTakenError();
      }
    }
    const write = normalizeWrite(input);
    const authors = commentAuthor(write.comment, author, current);
    await this.db
      .update(blockedTests)
      .set({
        fullName: write.fullName,
        shortName: shortTestName(write.fullName),
        testcaseId: write.testcaseId,
        tmsTask: write.tmsTask,
        comment: write.comment,
        branchFilter: write.branchFilter,
        team: write.team,
        allowTrialRuns: write.allowTrialRuns,
        commentAuthorId: authors.commentAuthorId,
        commentAuthorName: authors.commentAuthorName,
      })
      .where(and(eq(blockedTests.projectId, projectId), eq(blockedTests.id, id)));
    const updated = await this.get(projectId, id);
    if (!updated) {
      return null;
    }
    await this.addEvent(projectId, "edit", updated, new Date(), author);
    return updated;
  }

  async unblock(projectId: number, id: string, author: BlockedTestAuthor): Promise<BlockedTest | null> {
    const current = await this.get(projectId, id);
    if (!current) {
      return null;
    }
    await this.db.delete(blockedTests).where(and(eq(blockedTests.projectId, projectId), eq(blockedTests.id, id)));
    await this.addEvent(projectId, "unblock", current, new Date(), author);
    return current;
  }

  async history(projectId: number): Promise<BlockedTestHistoryItem[]> {
    const rows = await this.db
      .select()
      .from(blockedTestEvents)
      .where(eq(blockedTestEvents.projectId, projectId))
      .orderBy(desc(blockedTestEvents.occurredAt));
    return rows.flatMap((row) => {
      const blockedTest = snapshot(row.blockedTest);
      if (!blockedTest || (row.event !== "block" && row.event !== "edit" && row.event !== "unblock")) {
        return [];
      }
      return [
        {
          id: row.id,
          projectId: row.projectId,
          date: toIso(row.occurredAt),
          event: row.event,
          authorId: row.authorId,
          authorName: row.authorName,
          blockedTest,
        },
      ];
    });
  }

  private async addEvent(
    projectId: number,
    event: BlockedTestEvent,
    blockedTest: BlockedTest,
    at: Date,
    author: BlockedTestAuthor,
  ): Promise<void> {
    await this.db.insert(blockedTestEvents).values({
      id: randomUUID(),
      projectId,
      event,
      occurredAt: at,
      authorId: author.id,
      authorName: author.name,
      blockedTest,
    });
  }
}
