import assert from "node:assert/strict";
import test from "node:test";

import {
  fillIntegrationTemplate,
  gitlabProjectRef,
  integrationCatalog,
  integrationSystem,
  mergeSecrets,
  missingRequiredFields,
  projectIntegrationHasValues,
  splitSystemFields,
} from "./integrations.js";

test("two Jira systems can exist as separate catalog entries of the same type", () => {
  const jira = integrationSystem("jira");
  assert.equal(jira?.label, "Jira");
  assert.equal(jira?.globalFields.some((field) => field.key === "apiToken" && field.kind === "secret"), true);
  assert.equal(jira?.globalFields.some((field) => field.key === "username"), false);
  assert.equal(jira?.globalFields.some((field) => field.key === "password"), false);
});

test("GitLab project binding uses projectId and projectPath", () => {
  const gitlab = integrationSystem("gitlab");
  assert.deepEqual(
    gitlab?.projectFields.map((field) => field.key),
    ["projectId", "projectPath"],
  );
  assert.equal(gitlab?.projectFields.some((field) => field.key === "jobId"), false);
  assert.equal(gitlabProjectRef({ projectId: "12", projectPath: "group/project" }), "12");
  assert.equal(gitlabProjectRef({ projectPath: "group/project" }), "group/project");
});

test("Jira keeps a project key for later task creation", () => {
  const jira = integrationSystem("jira");
  assert.deepEqual(
    jira?.projectFields.map((field) => field.key),
    ["projectKey"],
  );
});

test("a project integration draft is empty until a field has text", () => {
  assert.equal(projectIntegrationHasValues({}), false);
  assert.equal(projectIntegrationHasValues({ projectKey: "  " }), false);
  assert.equal(projectIntegrationHasValues({ projectKey: "QA" }), true);
});

test("each system keeps only its own fields", () => {
  const github = integrationSystem("github");
  const slack = integrationSystem("slack");
  const qamelot = integrationSystem("qamelot");
  assert.deepEqual(
    github?.globalFields.map((field) => field.key),
    ["baseUrl", "apiUrl", "token"],
  );
  assert.deepEqual(
    slack?.globalFields.map((field) => field.key),
    ["token"],
  );
  assert.deepEqual(qamelot?.globalFields, []);
  assert.equal(integrationCatalog.filter((item) => item.category === "tms").some((item) => item.id === "qamelot"), true);
});

test("an empty secret on edit keeps the stored value", () => {
  assert.deepEqual(mergeSecrets({ token: "old" }, { token: "" }), { token: "old" });
  assert.deepEqual(mergeSecrets({ token: "old" }, { token: "new" }), { token: "new" });
});

test("required secrets are satisfied when they are already stored", () => {
  const jira = integrationSystem("jira");
  assert.ok(jira);
  const split = splitSystemFields(jira, {
    baseUrl: "https://jira.example",
    apiToken: "",
  });
  assert.deepEqual(missingRequiredFields(jira.globalFields, { ...split.config, ...split.secrets }), [
    "API token",
  ]);
  assert.deepEqual(
    missingRequiredFields(jira.globalFields, { ...split.config, ...split.secrets }, { apiToken: true }),
    [],
  );
});

test("a TMS template fills run and case links from the integration", () => {
  assert.equal(
    fillIntegrationTemplate("{baseUrl}/launch/{runId}", {
      baseUrl: "https://allure.example",
      runId: "44",
    }),
    "https://allure.example/launch/44",
  );
});
