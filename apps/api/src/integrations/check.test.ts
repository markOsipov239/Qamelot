import assert from "node:assert/strict";
import test from "node:test";

import { checkIntegrationConnection, connectionErrorReason } from "./check.js";

test("a failed remote reply becomes the connection error reason", async () => {
  const result = await checkIntegrationConnection({
    system: "github",
    config: { baseUrl: "https://github.com", apiUrl: "https://api.github.com" },
    secrets: { token: "bad" },
    http: async () => ({ ok: false, status: 401, body: "Bad credentials" }),
  });
  assert.deepEqual(result, { ok: false, reason: "Bad credentials" });
});

test("a project check asks the remote for that project after the global login works", async () => {
  const calls: { url: string; authorization: string }[] = [];
  const result = await checkIntegrationConnection({
    system: "jira",
    config: { baseUrl: "https://jira.example" },
    secrets: { apiToken: "token" },
    project: { projectKey: "QA" },
    http: async (url, headers) => {
      calls.push({ url, authorization: headers.authorization ?? "" });
      return { ok: true, status: 200, body: "{}" };
    },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [
    { url: "https://jira.example/rest/api/2/myself", authorization: "Bearer token" },
    { url: "https://jira.example/rest/api/2/project/QA", authorization: "Bearer token" },
  ]);
});

test("a GitLab project check uses the project id", async () => {
  const calls: string[] = [];
  const result = await checkIntegrationConnection({
    system: "gitlab",
    config: { baseUrl: "https://gitlab.example" },
    secrets: { token: "token" },
    project: { projectId: "12", projectPath: "group/project" },
    http: async (url) => {
      calls.push(url);
      return { ok: true, status: 200, body: "{}" };
    },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(calls, ["https://gitlab.example/api/v4/user", "https://gitlab.example/api/v4/projects/12"]);
});

test("a network failure keeps the nested fetch cause as the reason", () => {
  const error = new Error("fetch failed");
  error.cause = Object.assign(new Error("getaddrinfo ENOTFOUND jira.example.invalid"), {
    code: "ENOTFOUND",
  });
  assert.equal(
    connectionErrorReason(error),
    "fetch failed: getaddrinfo ENOTFOUND jira.example.invalid: ENOTFOUND",
  );
});

test("Qamelot TMS needs no remote call", async () => {
  const result = await checkIntegrationConnection({
    system: "qamelot",
    config: {},
    secrets: {},
    http: async () => {
      throw new Error("should not call the network");
    },
  });
  assert.deepEqual(result, { ok: true, reason: "" });
});
