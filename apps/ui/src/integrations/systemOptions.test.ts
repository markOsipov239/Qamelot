import assert from "node:assert/strict";
import test from "node:test";

import { filterIntegrationSystems, matchIntegrationSystem } from "./systemOptions.ts";

test("typed text keeps only systems whose option label contains it", () => {
  assert.deepEqual(
    filterIntegrationSystems("jir").map((item) => item.id),
    ["jira"],
  );
  assert.deepEqual(
    filterIntegrationSystems("task").map((item) => item.id),
    ["jira", "asana"],
  );
  assert.equal(filterIntegrationSystems("").length > 1, true);
});

test("save accepts only a value that matches a catalog system", () => {
  assert.equal(matchIntegrationSystem("Task trackers · Jira"), "jira");
  assert.equal(matchIntegrationSystem("Jira"), "jira");
  assert.equal(matchIntegrationSystem("jira"), "jira");
  assert.equal(matchIntegrationSystem("jir"), "");
  assert.equal(matchIntegrationSystem("not-a-system"), "");
  assert.equal(matchIntegrationSystem("  "), "");
});
