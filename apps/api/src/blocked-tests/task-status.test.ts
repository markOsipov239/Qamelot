import assert from "node:assert/strict";
import test from "node:test";

import { lookupTaskStatuses, parseAsanaStatus, parseJiraStatus } from "./task-status.js";

test("Jira status uses the issue name and original status color", () => {
  assert.deepEqual(
    parseJiraStatus(
      "QA-9",
      JSON.stringify({ fields: { status: { name: "Done", statusCategory: { colorName: "success" } } } }),
    ),
    { task: "QA-9", title: null, statusName: "Done", statusColor: "success" },
  );
  assert.deepEqual(
    parseJiraStatus(
      "QA-9",
      JSON.stringify({
        fields: { status: { name: "In Progress", statusColor: "inprogress", statusCategory: { colorName: "default" } } },
      }),
    ),
    { task: "QA-9", title: null, statusName: "In Progress", statusColor: "inprogress" },
  );
});

test("Asana status is Completed or Open with the default color", () => {
  assert.deepEqual(parseAsanaStatus("11", JSON.stringify({ data: { completed: true } })), {
    task: "11",
    title: null,
    statusName: "Completed",
    statusColor: "default",
  });
  assert.deepEqual(parseAsanaStatus("11", JSON.stringify({ data: { completed: false, name: "Fix login" } })), {
    task: "11",
    title: "Fix login",
    statusName: "Open",
    statusColor: "default",
  });
});

test("Jira status still parses when the issue payload is longer than a connection-check body", () => {
  const body = JSON.stringify({
    expand: "renderedFields,names,schema,operations,editmeta,changelog,versionedRepresentations",
    id: "10001",
    self: "https://jira.example/rest/api/2/issue/10001",
    key: "QAAUTO-76",
    fields: { status: { name: "New", statusCategory: { colorName: "default" } } },
    extra: "x".repeat(520),
  });
  assert.equal(body.length > 500, true);
  assert.deepEqual(parseJiraStatus("QAAUTO-76", body), {
    task: "QAAUTO-76",
    title: null,
    statusName: "New",
    statusColor: "default",
  });
});

test("task status lookup asks the tracker and keeps unknown tasks", async () => {
  const calls: string[] = [];
  const statuses = await lookupTaskStatuses(
    { system: "jira", baseUrl: "https://jira.example", token: "token" },
    ["QA-9", "QA-9", "https://jira.example/browse/QA-10"],
    async (url, headers) => {
      calls.push(`${url} ${headers.authorization}`);
      if (url.includes("QA-10")) {
        return { ok: false, status: 404, body: "missing" };
      }
      return {
        ok: true,
        status: 200,
        body: JSON.stringify({
          fields: { summary: "Login fails", status: { name: "In Progress", statusCategory: { colorName: "inprogress" } } },
        }),
      };
    },
  );
  assert.deepEqual(calls, [
    "https://jira.example/rest/api/2/issue/QA-9?fields=status,summary Bearer token",
    "https://jira.example/rest/api/2/issue/QA-10?fields=status,summary Bearer token",
  ]);
  assert.deepEqual(statuses, [
    { task: "QA-9", title: "Login fails", statusName: "In Progress", statusColor: "inprogress" },
    { task: "https://jira.example/browse/QA-10", title: null, statusName: null, statusColor: "default" },
  ]);
});

test("Asana lookup keeps the status name and returns the default color", async () => {
  const statuses = await lookupTaskStatuses(
    { system: "asana", baseUrl: "https://app.asana.com", token: "token" },
    ["11"],
    async () => ({
      ok: true,
      status: 200,
      body: JSON.stringify({ data: { completed: false, name: "Fix login" } }),
    }),
  );
  assert.deepEqual(statuses, [{ task: "11", title: "Fix login", statusName: "Open", statusColor: "default" }]);
});
