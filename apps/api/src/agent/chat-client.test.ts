import assert from "node:assert/strict";
import test from "node:test";

import { assistantText, assistantTurn, chatCompletionsUrl, openAiChat, tokenUsage } from "./chat-client.js";

test("usage is read only when both token counts are valid", () => {
  assert.deepEqual(tokenUsage({ usage: { prompt_tokens: 12, completion_tokens: 4 } }), { input: 12, output: 4 });
  assert.deepEqual(tokenUsage({ usage: { prompt_tokens: 0, completion_tokens: 0 } }), { input: 0, output: 0 });
  assert.equal(tokenUsage({ usage: { prompt_tokens: 12 } }), undefined);
  assert.equal(tokenUsage({ usage: { prompt_tokens: -1, completion_tokens: 4 } }), undefined);
  assert.equal(tokenUsage(null), undefined);
});

test("адрес завершения чата строится от базового URL", () => {
  assert.equal(chatCompletionsUrl("http://host/v1/"), "http://host/v1/chat/completions");
  assert.equal(chatCompletionsUrl("http://host/v1"), "http://host/v1/chat/completions");
});

test("из ответа читается текст ассистента", () => {
  assert.equal(
    assistantText({ choices: [{ message: { content: "pong" } }] }),
    "pong",
  );
  assert.throws(() => assistantText({ choices: [] }), /did not respond/);
});

test("из ответа читаются вызовы инструментов", () => {
  assert.deepEqual(
    assistantTurn({
      choices: [
        {
          message: {
            content: "",
            tool_calls: [
              {
                id: "call_1",
                function: { name: "create_project", arguments: { name: "Lab" } },
              },
            ],
          },
        },
      ],
    }),
    {
      type: "tools",
      content: "",
      calls: [{ id: "call_1", name: "create_project", arguments: '{"name":"Lab"}' }],
    },
  );
});

test("клиент отправляет модель и историю и не добавляет ключ, если его нет", async () => {
  let seen: { url: string; headers: Record<string, string>; body: unknown } | undefined;
  const chat = openAiChat(async (url, init) => {
    seen = {
      url: String(url),
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)),
    };
    return new Response(JSON.stringify({ choices: [{ message: { content: "pong" } }] }), {
      status: 200,
    });
  });

  const turn = await chat.complete({
    endpoint: { baseUrl: "http://model/v1", apiKey: "" },
    model: "qwen2.5:14b",
    messages: [{ role: "user", content: "ping" }],
  });

  assert.deepEqual(turn, { type: "message", content: "pong" });
  assert.equal(seen?.url, "http://model/v1/chat/completions");
  assert.equal(seen?.headers.authorization, undefined);
  assert.deepEqual(seen?.body, {
    model: "qwen2.5:14b",
    messages: [{ role: "user", content: "ping" }],
    stream: false,
  });
});

test("клиент отправляет инструменты API, когда они заданы", async () => {
  let body: unknown;
  const chat = openAiChat(async (_url, init) => {
    body = JSON.parse(String(init?.body));
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: null,
              tool_calls: [{ id: "call_1", function: { name: "list_projects", arguments: "{}" } }],
            },
          },
        ],
      }),
      { status: 200 },
    );
  });

  const turn = await chat.complete({
    endpoint: { baseUrl: "http://model/v1", apiKey: "" },
    model: "qwen2.5:14b",
    messages: [{ role: "user", content: "list projects" }],
    tools: [
      {
        type: "function",
        function: { name: "list_projects", description: "GET /api/v1/projects", parameters: { type: "object" } },
      },
    ],
  });

  assert.deepEqual(turn, {
    type: "tools",
    content: "",
    calls: [{ id: "call_1", name: "list_projects", arguments: "{}" }],
  });
  assert.deepEqual(body, {
    model: "qwen2.5:14b",
    messages: [{ role: "user", content: "list projects" }],
    stream: false,
    tool_choice: "auto",
    tools: [
      {
        type: "function",
        function: { name: "list_projects", description: "GET /api/v1/projects", parameters: { type: "object" } },
      },
    ],
  });
});
