import assert from "node:assert/strict";
import test from "node:test";

import type { IntegrationRecord, ProjectIntegrationRecord } from "@qamelot/contracts";

import {
  addedIdsFromBound,
  draftsFromBound,
  integrationsAvailableToAdd,
  integrationsToSave,
  missingProjectIntegrationFields,
} from "./projectIntegrationDrafts.ts";

const gitlab: IntegrationRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "GitLab",
  system: "gitlab",
  category: "cicd",
  config: {},
  templates: {},
  secretsSet: {},
};

const qamelot: IntegrationRecord = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Qamelot TMS",
  system: "qamelot",
  category: "tms",
  config: {},
  templates: {},
  secretsSet: {},
};

test("an old GitLab path is shown as projectPath", () => {
  const bound: ProjectIntegrationRecord[] = [
    {
      projectId: 1,
      integrationId: gitlab.id,
      name: gitlab.name,
      system: "gitlab",
      category: "cicd",
      config: { path: "group/project", jobId: "9" },
      globalConfig: {},
      templates: {},
    },
  ];
  assert.equal(draftsFromBound([gitlab], bound)[gitlab.id]?.projectPath, "group/project");
  assert.deepEqual(addedIdsFromBound(bound), [gitlab.id]);
});

test("only added integrations are saved, and unused global ones stay available", () => {
  assert.deepEqual(integrationsAvailableToAdd([gitlab, qamelot], [gitlab.id]), [qamelot]);
  assert.deepEqual(
    integrationsToSave([gitlab, qamelot], [gitlab.id], {
      [gitlab.id]: { projectId: "12", projectPath: "group/project" },
      [qamelot.id]: {},
    }),
    [{ integrationId: gitlab.id, config: { projectId: "12", projectPath: "group/project" } }],
  );
  assert.deepEqual(integrationsToSave([gitlab, qamelot], [], {}), []);
});

test("save reports missing project fields on added integrations", () => {
  assert.deepEqual(missingProjectIntegrationFields([gitlab], [gitlab.id], { [gitlab.id]: {} }), [
    "GitLab: Project ID",
    "GitLab: Project path",
  ]);
  assert.deepEqual(
    missingProjectIntegrationFields([gitlab, qamelot], [qamelot.id], { [qamelot.id]: {} }),
    [],
  );
});
