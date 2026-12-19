import { eq } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import { agentSettings } from "../db/schema.js";
import type { AgentStore, StoredAgentRecord, StoredAgentSettings } from "./agent.store.js";

const settingsId = "default";

export class DrizzleAgentStore implements AgentStore {
  constructor(private readonly db: AppDatabase) {}

  async get(): Promise<StoredAgentRecord | null> {
    const rows = await this.db
      .select({
        chatModel: agentSettings.chatModel,
        embeddingModel: agentSettings.embeddingModel,
        rules: agentSettings.rules,
      })
      .from(agentSettings)
      .where(eq(agentSettings.id, settingsId))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(settings: StoredAgentSettings): Promise<void> {
    await this.db
      .insert(agentSettings)
      .values({ id: settingsId, ...settings, rules: "" })
      .onConflictDoUpdate({
        target: agentSettings.id,
        set: {
          chatModel: settings.chatModel,
          embeddingModel: settings.embeddingModel,
        },
      });
  }

  async saveRules(rules: string): Promise<void> {
    await this.db
      .update(agentSettings)
      .set({ rules })
      .where(eq(agentSettings.id, settingsId));
  }
}
