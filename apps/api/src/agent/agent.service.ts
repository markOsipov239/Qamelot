import {
  agentIsConfigured,
  type AgentSettings,
  type ChatMessage,
  type ChatReply,
  type ChatView,
} from "@qamelot/contracts";

import type { OpenSession } from "../auth/auth.service.js";
import type { AgentStore, StoredAgentSettings } from "./agent.store.js";
import type { ChatCompletion, LlmEndpoint, ModelMessage, ToolDefinition } from "./chat-client.js";
import { agentPrompt, crownAgentRules, hardcodedAgentRules } from "./instructions.js";
import {
  hasInvalidLogsFilterId,
  invalidFilterCorrection,
  repairSavedFilterReply,
  savedFilterFromTool,
  type SavedFilterRef,
} from "./saved-filter-reply.js";

export type ApiToolResult = {
  status: number;
  body: unknown;
};

export class AgentUnavailableError extends Error {
  constructor(message = "The model did not respond") {
    super(message);
    this.name = "AgentUnavailableError";
  }
}

export type AgentApiTools = {
  tools(): ToolDefinition[];
  call(session: OpenSession, token: string, name: string, rawArgs: string): Promise<ApiToolResult>;
};

const toolRoundLimit = 8;

/** Avatar data URLs are too large for the model and hide the rest of the tool result. */
export function toolResultForModel(result: ApiToolResult): string {
  return JSON.stringify(result, (key, value) =>
    key === "avatar" && typeof value === "string" && value.length > 0 ? "[image]" : value,
  );
}

export class AgentService {
  constructor(
    private readonly store: AgentStore,
    private readonly endpoint: LlmEndpoint = { baseUrl: "", apiKey: "" },
    private readonly chat: ChatCompletion = {
      complete: async () => ({ type: "message", content: "" }),
    },
    private readonly projectRules: (projectId: string) => Promise<string> = async () => "",
    private readonly api: AgentApiTools | null = null,
    private readonly onError: (error: unknown) => void = () => undefined,
    private readonly onTool: (name: string, status: number) => void = () => undefined,
  ) {}

  async settings(): Promise<AgentSettings> {
    const stored = await this.store.get();
    const chatModel = stored?.chatModel ?? "";
    const embeddingModel = stored?.embeddingModel ?? "";
    return {
      chatModel,
      embeddingModel,
      rules: stored?.rules ?? "",
      hardcodedRules: hardcodedAgentRules,
      crownRules: crownAgentRules,
      configured: agentIsConfigured(chatModel),
    };
  }

  async saveRules(rules: string): Promise<AgentSettings> {
    await this.store.saveRules(rules);
    return this.settings();
  }

  async reply(input: {
    session: OpenSession;
    token: string;
    role: string;
    userRules: string;
    messages: ChatMessage[];
    view: ChatView;
    crown: boolean;
  }): Promise<ChatReply> {
    const settings = await this.settings();
    if (!settings.configured || !this.endpoint.baseUrl) {
      throw new AgentUnavailableError("The dialog model is not set");
    }
    const projectRules = input.view.projectId ? await this.projectRules(input.view.projectId) : "";
    const tools = this.api?.tools() ?? [];
    let messages: ModelMessage[] = agentPrompt({
      globalRules: settings.rules,
      projectRules,
      userRules: input.userRules,
      crown: input.crown,
      view: {
        path: input.view.path,
        title: input.view.title,
        role: input.role,
        ...(input.view.projectId ? { projectId: input.view.projectId } : {}),
      },
      messages: input.messages,
    });
    try {
      let savedFilter: SavedFilterRef | null = null;
      let filterRepairAsked = false;
      for (let round = 0; round < toolRoundLimit; round += 1) {
        const turn = await this.chat.complete({
          endpoint: this.endpoint,
          model: settings.chatModel,
          messages,
          ...(tools.length > 0 ? { tools } : {}),
        });
        if (turn.type === "message") {
          const content = repairSavedFilterReply(turn.content, savedFilter);
          if (!filterRepairAsked && tools.length > 0 && hasInvalidLogsFilterId(content)) {
            filterRepairAsked = true;
            messages = [
              ...messages,
              { role: "assistant", content: turn.content },
              { role: "user", content: invalidFilterCorrection },
            ];
            continue;
          }
          return { message: { role: "assistant", content } };
        }
        if (!this.api) {
          throw new AgentUnavailableError();
        }
        const results: ModelMessage[] = [];
        for (const call of turn.calls) {
          const result = await this.api.call(input.session, input.token, call.name, call.arguments);
          this.onTool(call.name, result.status);
          if (call.name === "save_search_filter" && result.status < 300) {
            savedFilter = savedFilterFromTool(result.body) ?? savedFilter;
          }
          results.push({
            role: "tool",
            tool_call_id: call.id,
            content: toolResultForModel(result),
          });
        }
        messages = [
          ...messages,
          {
            role: "assistant",
            content: turn.content,
            tool_calls: turn.calls.map((call) => ({
              id: call.id,
              type: "function" as const,
              function: { name: call.name, arguments: call.arguments },
            })),
          },
          ...results,
        ];
      }
      throw new AgentUnavailableError();
    } catch (error) {
      if (error instanceof AgentUnavailableError) {
        throw error;
      }
      this.onError(error);
      throw new AgentUnavailableError();
    }
  }
}

/** Writes the model names from the environment. A later start replaces the previous names. */
export async function ensureAgentSettings(
  store: AgentStore,
  seed: StoredAgentSettings,
): Promise<void> {
  await store.save(seed);
}
