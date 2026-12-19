import assert from "node:assert/strict";
import test from "node:test";

import { chatLinkLabel, chatLinkTarget, parseChatMarkdown, parseInline, safeChatHref } from "./chatMarkdown.ts";

test("ответ модели разбирает markdown, json и ссылки", () => {
  assert.deepEqual(parseChatMarkdown("## Logs\n\nOpen **WARN** at `/admin/logs`."), [
    { type: "heading", level: 2, children: [{ type: "text", text: "Logs" }] },
    {
      type: "paragraph",
      children: [
        { type: "text", text: "Open " },
        { type: "strong", children: [{ type: "text", text: "WARN" }] },
        { type: "text", text: " at " },
        { type: "code", text: "/admin/logs" },
        { type: "text", text: "." },
      ],
    },
  ]);
  assert.deepEqual(parseChatMarkdown('```json\n{"status":"ok"}\n```'), [
    { type: "json", text: '{\n  "status": "ok"\n}' },
  ]);
  assert.deepEqual(parseChatMarkdown('{"status":"ok"}'), [{ type: "json", text: '{\n  "status": "ok"\n}' }]);
  assert.deepEqual(parseInline("Open /admin/logs?filter=1"), [
    { type: "text", text: "Open " },
    {
      type: "link",
      href: "/admin/logs?filter=1",
      children: [{ type: "text", text: "/admin/logs?filter=1" }],
    },
  ]);
  assert.deepEqual(parseInline("See [logs](/admin/logs?filter=1) and https://example.com/docs."), [
    { type: "text", text: "See " },
    { type: "link", href: "/admin/logs?filter=1", children: [{ type: "text", text: "logs" }] },
    { type: "text", text: " and " },
    {
      type: "link",
      href: "https://example.com/docs",
      children: [{ type: "text", text: "https://example.com/docs" }],
    },
    { type: "text", text: "." },
  ]);
});

test("опасная ссылка остаётся текстом, внутренний адрес открывается в приложении", () => {
  assert.equal(safeChatHref("javascript:alert(1)"), null);
  assert.deepEqual(parseInline("[run](javascript:alert(1))"), [{ type: "text", text: "run" }]);
  assert.deepEqual(chatLinkTarget("http://localhost:5173/admin/logs?filter=1", "http://localhost:5173"), {
    internal: true,
    href: "/admin/logs?filter=1",
  });
  assert.deepEqual(chatLinkTarget("https://example.com/docs", "http://localhost:5173"), {
    internal: false,
    href: "https://example.com/docs",
  });
});

test("видимая часть ссылки короче полного пути", () => {
  const href = "/admin/logs?filter=f17d3d3a-7f89-4320-86e6-8c03467b508d";
  assert.equal(chatLinkLabel(href, href, "http://localhost:5173"), "Logs");
  assert.equal(
    chatLinkLabel(`http://localhost:5173${href}`, `http://localhost:5173${href}`, "http://localhost:5173"),
    "Logs",
  );
  assert.equal(chatLinkLabel(href, "Logs", "http://localhost:5173"), "Logs");
  assert.equal(chatLinkLabel("/projects/4", "/projects/4", "http://localhost:5173"), "Project 4");
  assert.equal(
    chatLinkLabel("https://example.com/very/long/path/to/a/document", "https://example.com/very/long/path/to/a/document", "http://localhost:5173"),
    "example.com",
  );
});

test("markdown-ссылка в квадратных скобках не становится блоком json", () => {
  assert.deepEqual(parseChatMarkdown("[Logs](/admin/logs?filter=4f0c23eb-b2db-4d0d-8c4d-00b806ddb2b7)"), [
    {
      type: "paragraph",
      children: [
        {
          type: "link",
          href: "/admin/logs?filter=4f0c23eb-b2db-4d0d-8c4d-00b806ddb2b7",
          children: [{ type: "text", text: "Logs" }],
        },
      ],
    },
  ]);
  assert.deepEqual(parseChatMarkdown('[{"status":"ok"}]'), [
    { type: "json", text: '[\n  {\n    "status": "ok"\n  }\n]' },
  ]);
});

test("список и курсив в ответе модели сохраняют пункты", () => {
  assert.deepEqual(parseChatMarkdown("- first\n- *second*"), [
    {
      type: "list",
      ordered: false,
      items: [[{ type: "text", text: "first" }], [{ type: "em", children: [{ type: "text", text: "second" }] }]],
    },
  ]);
});
