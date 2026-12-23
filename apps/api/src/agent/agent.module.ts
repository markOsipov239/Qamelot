import { Module, type DynamicModule } from "@nestjs/common";
import { parseProjectId } from "@qamelot/contracts";
import type { Pool } from "pg";

import { AuthService } from "../auth/auth.service.js";
import type { AppDatabase } from "../db/database.js";
import { DirectoryStore } from "../directory/directory.store.js";
import { LogFile } from "../logs/log-file.js";
import { BlockedTestsStore } from "../blocked-tests/blocked-tests.store.js";
import { SearchFilterStore } from "../search/search-filter.store.js";
import { TestrunsStore } from "../testruns/testruns.store.js";
import { AgentController } from "./agent.controller.js";
import { AgentService, type AgentApiTools } from "./agent.service.js";
import type { LlmEndpoint } from "./chat-client.js";
import { openAiChat } from "./chat-client.js";
import { DrizzleAgentStore } from "./drizzle-agent.store.js";
import { ServiceApi } from "./service-api.js";
import { TokenUsageStore } from "./token-usage.store.js";
import { ConversationStore } from "./conversation.store.js";
import { contextPolicy, ModelGate } from "./context-budget.js";

@Module({})
export class AgentModule {
  static register(
    db: AppDatabase,
    auth: AuthService,
    endpoint: LlmEndpoint,
    pool: Pool,
    databaseUrl: string,
    logs: LogFile,
    filters: SearchFilterStore,
    testruns: TestrunsStore,
    blockedTests: BlockedTestsStore,
  ): DynamicModule {
    const directory = new DirectoryStore(db);
    const usage = new TokenUsageStore(pool);
    const policy = contextPolicy();
    const conversations = new ConversationStore(pool, policy);
    let api: ServiceApi | undefined;
    const tools: AgentApiTools = {
      tools: () => api?.tools() ?? [],
      call: (session, token, name, rawArgs) => {
        if (!api) {
          return Promise.resolve({ status: 503, body: { message: "API tools are not ready" } });
        }
        return api.call(session, token, name, rawArgs);
      },
    };
    const agent = new AgentService(
      new DrizzleAgentStore(db),
      endpoint,
      openAiChat(fetch, new ModelGate(policy.parallel, policy.queue), policy.outputParameter),
      (projectId) => {
        const id = parseProjectId(projectId);
        return id ? directory.projectRules(id) : Promise.resolve("");
      },
      tools,
      (error) => {
        const message = error instanceof Error ? error.message : "The model did not respond";
        void logs.append("error", `Agent chat failed: ${message}`);
      },
      (name, status) => {
        void logs.append("info", `Agent tool ${name} ${status}`);
      },
      (userId, model, counts) => usage.record(userId, model, counts),
      policy,
    );
    api = new ServiceApi({ auth, directory, agent, pool, databaseUrl, logs, filters, testruns, blockedTests });
    return {
      module: AgentModule,
      controllers: [AgentController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: AgentService, useValue: agent },
        { provide: TokenUsageStore, useValue: usage },
        { provide: ConversationStore, useValue: conversations },
      ],
    };
  }
}
