export const chatTimeoutMs = 120_000;
import { AgentLimitError, ModelGate } from "./context-budget.js";
import { redactSecrets } from "./redaction.js";

export type ToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ToolCall = {
  id: string;
  name: string;
  arguments: string;
};

export type ModelMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type TokenUsage = { input: number; output: number };

export type ModelTurn = (
  | { type: "message"; content: string }
  | { type: "tools"; content: string; calls: ToolCall[] }) & { usage?: TokenUsage };

export function tokenUsage(body: unknown): TokenUsage | undefined {
  const usage = (body as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } } | null)?.usage;
  const valid = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (!usage || !valid(usage.prompt_tokens) || !valid(usage.completion_tokens)) return undefined;
  return { input: usage.prompt_tokens, output: usage.completion_tokens };
}

export type LlmEndpoint = {
  baseUrl: string;
  apiKey: string;
};

export type ChatCompletion = {
  complete(input: {
    endpoint: LlmEndpoint;
    model: string;
    messages: ModelMessage[];
    tools?: ToolDefinition[];
    maxTokens?: number;
  }): Promise<ModelTurn>;
};

export function chatCompletionsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
}

export function assistantTurn(body: unknown): ModelTurn {
  if (!body || typeof body !== "object") {
    throw new Error("The model did not respond");
  }
  const choices = (body as { choices?: unknown }).choices;
  const first = Array.isArray(choices) ? choices[0] : undefined;
  const message =
    first && typeof first === "object" ? (first as { message?: unknown }).message : undefined;
  if (!message || typeof message !== "object") {
    throw new Error("The model did not respond");
  }
  const calls = readToolCalls((message as { tool_calls?: unknown }).tool_calls);
  const content = (message as { content?: unknown }).content;
  const text = typeof content === "string" ? content : "";
  if (calls.length > 0) {
    return { type: "tools", content: text, calls };
  }
  if (text.trim().length === 0) {
    throw new Error("The model did not respond");
  }
  return { type: "message", content: text };
}

export function assistantText(body: unknown): string {
  const turn = assistantTurn(body);
  if (turn.type !== "message") {
    throw new Error("The model did not respond");
  }
  return turn.content;
}

function readToolCalls(value: unknown): ToolCall[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item, index) => {
    if (!item || typeof item !== "object") {
      return [];
    }
    const call = item as { id?: unknown; function?: { name?: unknown; arguments?: unknown } };
    const name = call.function?.name;
    if (typeof name !== "string" || name.trim().length === 0) {
      return [];
    }
    const rawArgs = call.function?.arguments;
    const args = typeof rawArgs === "string" ? rawArgs : JSON.stringify(rawArgs ?? {});
    return [{ id: typeof call.id === "string" && call.id ? call.id : `call_${index + 1}`, name, arguments: args }];
  });
}

export function openAiChat(
  fetchImpl: typeof fetch = fetch, gate?: ModelGate,
  outputParameter: "max_tokens" | "max_completion_tokens" = "max_tokens",
): ChatCompletion {
  return {
    async complete({ endpoint, model, messages, tools, maxTokens }) {
      const request = async (): Promise<ModelTurn> => {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (endpoint.apiKey) {
        headers.authorization = `Bearer ${endpoint.apiKey}`;
      }
      const response = await fetchImpl(chatCompletionsUrl(endpoint.baseUrl), {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          messages: messages.map((message) => ({
            ...message,
            content: redactSecrets(message.content),
            ...(message.role === "assistant" && message.tool_calls ? {
              tool_calls: message.tool_calls.map((call) => ({
                ...call, function: { ...call.function, arguments: redactSecrets(call.function.arguments) },
              })),
            } : {}),
          })),
          stream: false,
          ...(maxTokens ? { [outputParameter]: maxTokens } : {}),
          ...(tools && tools.length > 0 ? { tools, tool_choice: "auto" } : {}),
        }),
        signal: AbortSignal.timeout(chatTimeoutMs),
      });
      if (!response.ok) {
        if (response.status === 429 || response.status === 503) {
          throw new AgentLimitError("provider_limit", "The model provider is busy or rate limited. Try again later.");
        }
        if (response.status === 400 || response.status === 413) {
          const detail = await response.text();
          if (/context.length|context.window|maximum context|too many tokens|context_length_exceeded/i.test(detail)) {
            throw new AgentLimitError("context_limit", "The provider rejected the context size. Start a new chat or ask a shorter question.");
          }
        }
        throw new Error("The model did not respond");
      }
      const body: unknown = await response.json();
      const usage = tokenUsage(body);
      const finish = (body as { choices?: { finish_reason?: string }[] })?.choices?.[0]?.finish_reason;
      if (finish === "length") {
        const error = new AgentLimitError("output_limit", "The model reached its output limit. Ask for a shorter answer or narrow the task. Some actions may already have completed.");
        error.usage = usage;
        throw error;
      }
      const turn = assistantTurn(body);
      return usage ? { ...turn, usage } : turn;
      };
      return gate ? gate.run(request) : request();
    },
  };
}
