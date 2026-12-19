import assert from "node:assert/strict";
import test from "node:test";

import { outgoingMessages, readDraft, stepHistory, userDrafts } from "./chat.ts";

test("a blank draft is not sent", () => {
  assert.equal(outgoingMessages([], "   "), null);
});

test("a message is appended to the existing conversation", () => {
  const history = [{ role: "assistant" as const, content: "hello" }];
  assert.deepEqual(outgoingMessages(history, " ping "), [
    { role: "assistant", content: "hello" },
    { role: "user", content: "ping" },
  ]);
});

test("стрелка вверх возвращает предыдущие сообщения пользователя, вниз возвращает черновик", () => {
  const drafts = userDrafts([
    { role: "user", content: "first" },
    { role: "assistant", content: "reply" },
    { role: "user", content: "second" },
  ]);
  assert.deepEqual(drafts, ["first", "second"]);
  assert.deepEqual(stepHistory(drafts, null, "older", "typing"), { index: 1, text: "second" });
  assert.deepEqual(stepHistory(drafts, 1, "older", "typing"), { index: 0, text: "first" });
  assert.equal(stepHistory(drafts, 0, "older", "typing"), null);
  assert.deepEqual(stepHistory(drafts, 0, "newer", "typing"), { index: 1, text: "second" });
  assert.deepEqual(stepHistory(drafts, 1, "newer", "typing"), { index: null, text: "typing" });
});

test("сохранённый черновик читается, а пустое хранилище даёт пустое поле", () => {
  assert.equal(readDraft({ getItem: () => null }, "qamelot.shell.chatDraft"), "");
  assert.equal(readDraft({ getItem: () => "keep me" }, "qamelot.shell.chatDraft"), "keep me");
});
