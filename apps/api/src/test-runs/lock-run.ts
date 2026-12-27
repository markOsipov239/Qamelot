import { ConflictException, NotFoundException } from "@nestjs/common";
import { sql } from "drizzle-orm";
import type { AppDatabase } from "../db/database.js";

export async function lockRun(db: Pick<AppDatabase, "execute">, projectId: number, runId: string, reopen = false) {
  const { rows } = await db.execute<{ closed: boolean }>(sql`
    SELECT closed FROM tms_runs WHERE project_id = ${projectId} AND id = ${runId} FOR UPDATE`);
  if (!rows.length) throw new NotFoundException("Test run not found");
  if (rows[0].closed && !reopen) throw new ConflictException("Reopen the test run first");
}
