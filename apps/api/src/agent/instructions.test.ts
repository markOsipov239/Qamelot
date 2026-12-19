import assert from "node:assert/strict";
import test from "node:test";

import { agentPrompt, crownAgentRules, hardcodedAgentRules } from "./instructions.js";

const view = { path: "/", title: "Profile", role: "superadmin" };
const messages = [{ role: "user" as const, content: "hi" }];

test("правила идут в порядке код, глобальные, проект, пользователь, затем снимок страницы", () => {
  const prompt = agentPrompt({
    globalRules: "be formal",
    projectRules: "project glossary",
    userRules: "be brief",
    crown: false,
    view,
    messages,
  });
  assert.equal(prompt[0]?.role, "system");
  const text = prompt[0]?.content ?? "";
  const globalAt = text.indexOf("be formal");
  const projectAt = text.indexOf("project glossary");
  const userAt = text.indexOf("be brief");
  const viewAt = text.indexOf("Title: Profile");
  assert.ok(text.startsWith(hardcodedAgentRules));
  assert.equal(text.includes("You are Merlin, the Qamelot agent."), true);
  assert.equal(text.includes("Use the Qamelot API tools to read and change service data."), true);
  assert.equal(text.includes("call the matching API tool and answer from its result."), true);
  assert.equal(text.includes("After a tool returns, answer only from that result."), true);
  assert.equal(text.includes("save a search filter with a short human-readable name"), true);
  assert.equal(text.includes("Do not write level:warn or similar in q."), true);
  assert.equal(text.includes("You may format the answer with Markdown, fenced JSON, and links."), true);
  assert.equal(text.includes("human-readable filter name as the label"), true);
  assert.equal(text.includes("Never invent a filter id such as filter_id_123."), true);
  assert.equal(text.includes("Do not change service data."), false);
  assert.ok(globalAt < projectAt && projectAt < userAt && userAt < viewAt);
  assert.equal(text.includes("Role: superadmin"), true);
  assert.deepEqual(prompt[1], { role: "user", content: "hi" });
});

test("пустые уровни правил не попадают в запрос", () => {
  const text =
    agentPrompt({
      globalRules: "  ",
      projectRules: "",
      userRules: "",
      crown: false,
      view,
      messages,
    })[0]?.content ?? "";
  assert.equal(text.includes("Global rules"), false);
  assert.equal(text.includes("Project rules"), false);
  assert.equal(text.includes("User rules"), false);
  assert.equal(text.includes("Title: Profile"), true);
  assert.equal(text.includes(crownAgentRules), false);
});

test("корона добавляет захардкоженное обращение после границ и до глобальных правил", () => {
  const text =
    agentPrompt({
      globalRules: "be formal",
      projectRules: "",
      userRules: "",
      crown: true,
      view,
      messages,
    })[0]?.content ?? "";
  const crownAt = text.indexOf(crownAgentRules);
  const globalAt = text.indexOf("be formal");
  assert.ok(text.startsWith(hardcodedAgentRules));
  assert.ok(crownAt > 0 && crownAt < globalAt);
  assert.equal(text.includes("sire"), true);
  assert.equal(text.includes("your grace"), true);
  assert.equal(text.includes("сир"), false);
  assert.equal(text.includes("ваша светлость"), false);
});
