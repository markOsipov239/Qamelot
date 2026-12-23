import assert from "node:assert/strict";
import test from "node:test";
import { AgentLimitError, contextPolicy, estimateTokens, fitText, ModelGate } from "./context-budget.js";
import { openAiChat } from "./chat-client.js";

test("context policy validates configured limits", () => {
  assert.equal(contextPolicy({ LLM_CONTEXT_WINDOW: "8192", LLM_MAX_OUTPUT_TOKENS: "1024" }).output, 1024);
  assert.throws(() => contextPolicy({ LLM_CONTEXT_WINDOW: "100" }));
  assert.throws(() => contextPolicy({ LLM_MAX_CONCURRENT_REQUESTS: "0" }));
});

test("text fitting marks truncation and handles Unicode", () => {
  const text = fitText("Привет мир ".repeat(100), 100);
  assert.match(text, /Truncated/);
  assert.ok(estimateTokens(text) < 120);
});

test("model gate bounds waiting requests and releases the slot on failure", async () => {
  const gate = new ModelGate(1, 1);
  let release!: () => void;
  const first = gate.run(() => new Promise<void>((resolve) => { release = resolve; }));
  const second = gate.run(async () => "second");
  await assert.rejects(gate.run(async () => "third"), AgentLimitError);
  release();
  await first;
  assert.equal(await second, "second");
  await assert.rejects(gate.run(async () => { throw new Error("failed"); }));
  assert.equal(await gate.run(async () => "ready"), "ready");
});

test("truncated output retains usage for accounting", async () => {
  const chat = openAiChat(async () => new Response(JSON.stringify({
    choices: [{ finish_reason: "length", message: { content: "partial" } }],
    usage: { prompt_tokens: 10, completion_tokens: 20 },
  })));
  await assert.rejects(
    chat.complete({ endpoint: { baseUrl: "http://model/v1", apiKey: "" }, model: "test", messages: [] }),
    (error: unknown) => error instanceof AgentLimitError && error.code === "output_limit" && error.usage?.output === 20,
  );
});
