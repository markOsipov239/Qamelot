import assert from "node:assert/strict";
import test from "node:test";

import { cancelCicdJob, listCicdBranches, startCicdJob, type HttpSend } from "./cicd.js";

test("GitLab branches are read from paged repository replies", async () => {
  const urls: string[] = [];
  const http: HttpSend = async (url) => {
    urls.push(url);
    return { ok: true, status: 200, body: JSON.stringify([{ name: "main" }, { name: "dev" }]) };
  };
  const branches = await listCicdBranches(
    {
      system: "gitlab",
      config: { baseUrl: "https://gitlab.example" },
      secrets: { token: "token" },
      project: { projectId: "12", projectPath: "group/app" },
    },
    http,
  );
  assert.deepEqual(branches, ["main", "dev"]);
  assert.equal(urls[0], "https://gitlab.example/api/v4/projects/12/repository/branches?per_page=100&page=1");
});

test("starting a GitLab pipeline sends the branch and form params", async () => {
  const calls: { url: string; body: string }[] = [];
  const http: HttpSend = async (url, init) => {
    calls.push({ url, body: init.body ?? "" });
    return { ok: true, status: 201, body: "{}" };
  };
  const jobId = await startCicdJob(
    {
      system: "gitlab",
      config: { baseUrl: "https://gitlab.example" },
      secrets: { token: "token" },
      project: { projectId: "12" },
    },
    "dev",
    { TEST_RUN_ID: "run-1", SUITE: "smoke" },
    http,
  );
  assert.equal(jobId, null);
  assert.equal(calls[0]?.url, "https://gitlab.example/api/v4/projects/12/pipeline");
  assert.deepEqual(JSON.parse(calls[0]?.body ?? ""), {
    ref: "dev",
    variables: [
      { key: "TEST_RUN_ID", value: "run-1" },
      { key: "SUITE", value: "smoke" },
    ],
  });
});

test("a failed CI start becomes the error message", async () => {
  await assert.rejects(
    () =>
      startCicdJob(
        {
          system: "github",
          config: { apiUrl: "https://api.github.com" },
          secrets: { token: "token" },
          project: { owner: "octocat", repository: "hello", workflow: "ci.yml" },
        },
        "main",
        {},
        async () => ({ ok: false, status: 422, body: "Workflow does not have workflow_dispatch" }),
      ),
    /workflow_dispatch/,
  );
});

test("starting a GitLab pipeline returns the pipeline id", async () => {
  const jobId = await startCicdJob(
    {
      system: "gitlab",
      config: { baseUrl: "https://gitlab.example" },
      secrets: { token: "token" },
      project: { projectId: "12" },
    },
    "dev",
    { TEST_RUN_ID: "6617800000123" },
    async () => ({ ok: true, status: 201, body: JSON.stringify({ id: 88 }) }),
  );
  assert.equal(jobId, "88");
});

test("canceling a GitLab pipeline posts to the pipeline cancel endpoint", async () => {
  const calls: string[] = [];
  await cancelCicdJob(
    {
      system: "gitlab",
      config: { baseUrl: "https://gitlab.example" },
      secrets: { token: "token" },
      project: { projectId: "12" },
    },
    "88",
    async (url) => {
      calls.push(url);
      return { ok: true, status: 200, body: "{}" };
    },
  );
  assert.equal(calls[0], "https://gitlab.example/api/v4/projects/12/pipelines/88/cancel");
});
