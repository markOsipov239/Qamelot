import assert from "node:assert/strict";
import test from "node:test";

import { systemPrompts } from "./systemPrompts.ts";

test("системные промпты показывают постоянные правила и правила короны одним текстом", () => {
  const text = systemPrompts("Stay within bounds.", "Address the user as sire.");
  assert.equal(
    text,
    "Stay within bounds.\n\nCrown, when the crown in the agent chat is on:\nAddress the user as sire.",
  );
});

test("пустые системные промпты дают пустой блок", () => {
  assert.equal(systemPrompts("  ", ""), "");
});
