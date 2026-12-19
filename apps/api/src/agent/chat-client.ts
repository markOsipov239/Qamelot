export const chatTimeoutMs = 120_000;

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

export type ModelTurn =
  | { type: "message"; content: string }
  | { type: "tools"; content: string; calls: ToolCall[] };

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

export function openAiChat(fetchImpl: typeof fetch = fetch): ChatCompletion {
  return {
    async complete({ endpoint, model, messages, tools }) {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (endpoint.apiKey) {
        headers.authorization = `Bearer ${endpoint.apiKey}`;
      }
      const response = await fetchImpl(chatCompletionsUrl(endpoint.baseUrl), {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          ...(tools && tools.length > 0 ? { tools, tool_choice: "auto" } : {}),
        }),
        signal: AbortSignal.timeout(chatTimeoutMs),
      });
      if (!response.ok) {
        throw new Error("The model did not respond");
      }
      return assistantTurn(await response.json());
    },
  };
}
