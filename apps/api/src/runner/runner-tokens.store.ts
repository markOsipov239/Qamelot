import { hashSessionToken, newSessionToken } from "../auth/token.js";
import type { AppDatabase } from "../db/database.js";
import { projects, runnerTokens } from "../db/schema.js";
import { eq } from "drizzle-orm";

export class RunnerTokensStore {
  constructor(private readonly db: AppDatabase) {}

  async issue(projectId: number): Promise<string> {
    const token = newSessionToken();
    const tokenHash = hashSessionToken(token);
    const existing = await this.db.select().from(runnerTokens).where(eq(runnerTokens.projectId, projectId)).limit(1);
    if (existing[0]) {
      await this.db.update(runnerTokens).set({ tokenHash, createdAt: new Date() }).where(eq(runnerTokens.projectId, projectId));
    } else {
      await this.db.insert(runnerTokens).values({ projectId, tokenHash });
    }
    return token;
  }

  async projectIdForToken(token: string): Promise<number | null> {
    const tokenHash = hashSessionToken(token);
    const rows = await this.db.select().from(runnerTokens).where(eq(runnerTokens.tokenHash, tokenHash)).limit(1);
    return rows[0]?.projectId ?? null;
  }

  async projectByName(name: string): Promise<{ id: number; name: string } | null> {
    const rows = await this.db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.name, name)).limit(1);
    return rows[0] ?? null;
  }
}
