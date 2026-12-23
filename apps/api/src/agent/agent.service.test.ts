import assert from "node:assert/strict";
import test from "node:test";

import type { ChatView } from "@qamelot/contracts";

import type { OpenSession } from "../auth/auth.service.js";
import type { AgentStore, StoredAgentSettings } from "./agent.store.js";
import { AgentService, AgentUnavailableError, ensureAgentSettings, toolResultForModel, type AgentApiTools } from "./agent.service.js";
import { crownAgentRules, hardcodedAgentRules } from "./instructions.js";
import type { ChatCompletion, ModelMessage, ModelTurn } from "./chat-client.js";
import { AgentLimitError, contextPolicy } from "./context-budget.js";

const view: ChatView = { path: "/", title: "Profile" };

const session: OpenSession = {
  userId: "user-1",
  rules: "",
  user: {
    id: "11111111-1111-4111-8111-111111111111",
    username: "admin",
    displayName: "Admin",
    avatar: "",
    effectiveRole: { scope: "global", roleKey: "superadmin" },
    access: { superadmin: true, globalAdmin: true, projectIds: [], workerProjectIds: [], memberProjectIds: [] },
  },
};

function memoryStore(
  initial: StoredAgentSettings | null = null,
  rules = "",
): AgentStore & { saved: StoredAgentSettings | null } {
  const state = { saved: initial, rules };
  return {
    get saved() {
      return state.saved;
    },
    async get() {
      return state.saved ? { ...state.saved, rules: state.rules } : null;
    },
    async save(settings) {
      state.saved = settings;
    },
    async saveRules(next) {
      state.rules = next;
    },
  };
}

function replyInput(messages: { role: "user"; content: string }[] = [{ role: "user", content: "ping" }]) {
  return {
    session,
    token: "token-1",
    role: "superadmin",
    userRules: "",
    messages,
    view,
    crown: false,
  };
}

test("пустая диалоговая модель значит, что агент не настроен", async () => {
  const service = new AgentService(memoryStore({ chatModel: "", embeddingModel: "embed" }));
  assert.deepEqual(await service.settings(), {
    chatModel: "",
    embeddingModel: "embed",
    rules: "",
    hardcodedRules: hardcodedAgentRules,
    crownRules: crownAgentRules,
    configured: false,
  });
});

test("заданная диалоговая модель включает агента", async () => {
  const service = new AgentService(memoryStore({ chatModel: "local", embeddingModel: "embed" }));
  assert.deepEqual(await service.settings(), {
    chatModel: "local",
    embeddingModel: "embed",
    rules: "",
    hardcodedRules: hardcodedAgentRules,
    crownRules: crownAgentRules,
    configured: true,
  });
});

test("чат без диалоговой модели не вызывает клиент", async () => {
  let called = false;
  const chat: ChatCompletion = {
    complete: async () => {
      called = true;
      return { type: "message", content: "pong" };
    },
  };
  const service = new AgentService(
    memoryStore({ chatModel: "", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" },
    chat,
  );
  await assert.rejects(() => service.reply(replyInput()), AgentUnavailableError);
  assert.equal(called, false);
});

test("чат отправляет правила, снимок страницы и историю в настроенную модель", async () => {
  const seen: { model: string; messages: ModelMessage[] }[] = [];
  const chat: ChatCompletion = {
    complete: async (input) => {
      seen.push({ model: input.model, messages: input.messages });
      return { type: "message", content: "pong" };
    },
  };
  const service = new AgentService(
    memoryStore({ chatModel: "qwen2.5:14b", embeddingModel: "" }, "be formal"),
    { baseUrl: "http://model/v1", apiKey: "" },
    chat,
    async (projectId) => (projectId === "p1" ? "project glossary" : ""),
  );
  const reply = await service.reply({
    ...replyInput(),
    userRules: "be brief",
    view: { ...view, projectId: "p1" },
    crown: true,
  });
  assert.deepEqual(reply, { message: { role: "assistant", content: "pong" } });
  const text = seen[0]?.messages[0]?.content ?? "";
  const crownAt = text.indexOf(crownAgentRules);
  const globalAt = text.indexOf("be formal");
  const projectAt = text.indexOf("project glossary");
  const userAt = text.indexOf("be brief");
  const viewAt = text.indexOf("Title: Profile");
  assert.equal(seen[0]?.model, "qwen2.5:14b");
  assert.ok(text.startsWith(hardcodedAgentRules));
  assert.ok(crownAt > 0 && crownAt < globalAt && globalAt < projectAt && projectAt < userAt && userAt < viewAt);
  assert.equal(text.includes("Project: p1"), true);
  assert.deepEqual(seen[0]?.messages.at(-1), { role: "user", content: "ping" });
});

test("чат исполняет инструмент API и возвращает итоговый ответ модели", async () => {
  const turns: ModelTurn[] = [
    {
      type: "tools",
      content: "",
      calls: [{ id: "call_1", name: "create_project", arguments: '{"name":"Lab"}' }],
    },
    { type: "message", content: "Project Lab is ready." },
  ];
  const seen: ModelMessage[][] = [];
  const chat: ChatCompletion = {
    complete: async (input) => {
      seen.push(input.messages);
      const turn = turns.shift();
      if (!turn) {
        throw new Error("unexpected model call");
      }
      return turn;
    },
  };
  const calls: { name: string; args: string; token: string }[] = [];
  const api: AgentApiTools = {
    tools: () => [
      {
        type: "function",
        function: { name: "create_project", description: "POST /api/v1/projects", parameters: { type: "object" } },
      },
    ],
    async call(_session, token, name, args) {
      calls.push({ name, args, token });
      return { status: 200, body: { id: 4, name: "Lab" } };
    },
  };
  const service = new AgentService(
    memoryStore({ chatModel: "qwen2.5:14b", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" },
    chat,
    async () => "",
    api,
  );
  const reply = await service.reply(replyInput([{ role: "user", content: "create Lab" }]));
  assert.deepEqual(reply, { message: { role: "assistant", content: "Project Lab is ready." } });
  assert.deepEqual(calls, [{ name: "create_project", args: '{"name":"Lab"}', token: "token-1" }]);
  assert.deepEqual(seen[1]?.at(-2), {
    role: "assistant",
    content: "",
    tool_calls: [
      { id: "call_1", type: "function", function: { name: "create_project", arguments: '{"name":"Lab"}' } },
    ],
  });
  assert.deepEqual(seen[1]?.at(-1), {
    role: "tool",
    tool_call_id: "call_1",
    content: JSON.stringify({ status: 200, body: { id: 4, name: "Lab" } }),
  });
});

test("выдуманный id фильтра заставляет модель сохранить фильтр заново", async () => {
  const saved = {
    id: "f17d3d3a-7f89-4320-86e6-8c03467b508d",
    path: "/admin/logs?filter=f17d3d3a-7f89-4320-86e6-8c03467b508d",
    name: "Warn logs",
  };
  const turns: ModelTurn[] = [
    { type: "message", content: "Open [Logs](/admin/logs?filter=filter_id_123)" },
    {
      type: "tools",
      content: "",
      calls: [{ id: "call_1", name: "save_search_filter", arguments: '{"name":"Warn logs","payload":{"levels":["warn"]}}' }],
    },
    { type: "message", content: `Open [Warn logs](${saved.path})` },
  ];
  const chat: ChatCompletion = {
    complete: async () => {
      const turn = turns.shift();
      if (!turn) {
        throw new Error("unexpected model call");
      }
      return turn;
    },
  };
  const api: AgentApiTools = {
    tools: () => [
      {
        type: "function",
        function: { name: "save_search_filter", description: "POST /api/v1/search-filters", parameters: { type: "object" } },
      },
    ],
    async call() {
      return { status: 200, body: saved };
    },
  };
  const service = new AgentService(
    memoryStore({ chatModel: "qwen2.5:14b", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" },
    chat,
    async () => "",
    api,
  );
  const reply = await service.reply(replyInput([{ role: "user", content: "find warnings" }]));
  assert.deepEqual(reply, { message: { role: "assistant", content: `Open [Warn logs](${saved.path})` } });
});

test("сбой клиента становится недоступностью модели", async () => {
  const chat: ChatCompletion = {
    complete: async () => {
      throw new Error("offline");
    },
  };
  const service = new AgentService(
    memoryStore({ chatModel: "qwen2.5:14b", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" },
    chat,
  );
  await assert.rejects(() => service.reply(replyInput()), {
    name: "AgentUnavailableError",
    message: "The model did not respond",
  });
});

test("результат инструмента для модели прячет картинку аватара", () => {
  assert.equal(
    toolResultForModel({
      status: 200,
      body: { projects: [{ id: 1, name: "Camelot QA Lab", avatar: "data:image/jpeg;base64,abc" }] },
    }),
    JSON.stringify({
      status: 200,
      body: { projects: [{ id: 1, name: "Camelot QA Lab", avatar: "[image]" }] },
    }),
  );
});

test("старт записывает имена моделей из окружения", async () => {
  const store = memoryStore({ chatModel: "from-ui", embeddingModel: "embed" });
  await ensureAgentSettings(store, { chatModel: "from-env", embeddingModel: "" });
  assert.deepEqual(store.saved, { chatModel: "from-env", embeddingModel: "" });
});

test("long history is summarized and the consumed prefix is reported", async () => {
  const calls: ModelMessage[][] = [];
  const chat: ChatCompletion = { complete: async ({ messages }) => {
    calls.push(messages);
    return { type: "message", content: calls.length === 1 ? "Previous decisions" : "Answer" };
  } };
  const policy = contextPolicy({ LLM_CONTEXT_WINDOW: "4096", LLM_MAX_OUTPUT_TOKENS: "512" });
  const service = new AgentService(memoryStore({ chatModel: "test", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" }, chat, undefined, null, undefined, undefined, undefined, policy);
  let consumed = 0;
  const result = await service.reply({
    ...replyInput(),
    messages: Array.from({ length: 10 }, (_, index) => ({ role: "user" as const, content: String(index) + "x".repeat(1000) })),
    onCompact: async (summary, count) => { assert.equal(summary, "Previous decisions"); consumed = count; },
  });
  assert.ok(consumed > 0 && consumed < 10);
  assert.equal(calls.length, 2);
  assert.ok(calls[1].some((message) => message.content.includes("Previous decisions")));
  assert.ok(result.notices?.length);
});

test("oversized single message is rejected before calling the model", async () => {
  let calls = 0;
  const chat: ChatCompletion = { complete: async () => { calls++; return { type: "message", content: "Answer" }; } };
  const service = new AgentService(memoryStore({ chatModel: "test", embeddingModel: "" }),
    { baseUrl: "http://model/v1", apiKey: "" }, chat);
  await assert.rejects(service.reply(replyInput([{ role: "user", content: "x".repeat(100000) }])), AgentLimitError);
  assert.equal(calls, 0);
});
