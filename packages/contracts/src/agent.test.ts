import assert from "node:assert/strict";
import test from "node:test";

import { agentIsConfigured, agentSettingsUpdateSchema, chatRequestSchema } from "./agent.js";

test("агент настроен, когда задана диалоговая модель", () => {
  assert.equal(agentIsConfigured(""), false);
  assert.equal(agentIsConfigured("   "), false);
  assert.equal(agentIsConfigured("local"), true);
});

test("запрос чата требует хотя бы одно непустое сообщение", () => {
  assert.equal(chatRequestSchema.safeParse({ messages: [] }).success, false);
  assert.equal(
    chatRequestSchema.safeParse({ messages: [{ role: "user", content: "  " }] }).success,
    false,
  );
  const parsed = chatRequestSchema.parse({
    messages: [{ role: "user", content: " hello " }],
    view: { path: " / ", title: " Profile " },
  });
  assert.deepEqual(parsed.messages, [{ role: "user", content: "hello" }]);
  assert.deepEqual(parsed.view, { path: "/", title: "Profile" });
  assert.equal(parsed.crown, false);
  assert.equal(
    chatRequestSchema.parse({
      messages: parsed.messages,
      view: parsed.view,
      crown: true,
    }).crown,
    true,
  );
  assert.equal(chatRequestSchema.safeParse({ messages: parsed.messages }).success, false);
});

test("пустые имена моделей допустимы и означают, что агент выключен", () => {
  const parsed = agentSettingsUpdateSchema.parse({ chatModel: "  ", embeddingModel: "" });
  assert.deepEqual(parsed, { chatModel: "", embeddingModel: "" });
});
