import assert from "node:assert/strict";
import test from "node:test";

import { breadcrumbsFor } from "./breadcrumbs.ts";

test("testrun and timeline trails include the run identifier", () => {
  const project = { label: "Lab", href: "/projects/1" };
  const base = [
    { label: "Projects", href: "/projects" },
    project,
    { label: "Testruns", href: "/projects/1/testruns" },
    { label: "8059073712", href: "/projects/1/runs/8059073712" },
  ];
  assert.deepEqual(breadcrumbsFor("/projects/1/runs/8059073712", { project: "Lab" }), base);
  assert.deepEqual(breadcrumbsFor("/projects/1/runs/8059073712/timeline", { project: "Lab" }), [
    ...base, { label: "Timeline", href: "/projects/1/runs/8059073712/timeline" },
  ]);
});

test("project edit trail uses the project name and keeps each path clickable", () => {
  assert.deepEqual(breadcrumbsFor("/projects/1/edit", { project: "Camelot QA Lab" }), [
    { label: "Projects", href: "/projects" },
    { label: "Camelot QA Lab", href: "/projects/1" },
    { label: "Edit", href: "/projects/1/edit" },
  ]);
  assert.deepEqual(breadcrumbsFor("/projects/1/stats", { project: "Camelot QA Lab" }), [
    { label: "Projects", href: "/projects" },
    { label: "Camelot QA Lab", href: "/projects/1" },
    { label: "Stats", href: "/projects/1/stats" },
  ]);
  assert.deepEqual(breadcrumbsFor("/projects/1/cases/C12", { project: "Camelot QA Lab" }), [
    { label: "Projects", href: "/projects" },
    { label: "Camelot QA Lab", href: "/projects/1" },
    { label: "Testcases", href: "/projects/1/testcases" },
    { label: "C12", href: "/projects/1/cases/C12" },
  ]);
  assert.deepEqual(breadcrumbsFor("/projects/1/stats/C12", { project: "Camelot QA Lab" }), [
    { label: "Projects", href: "/projects" },
    { label: "Camelot QA Lab", href: "/projects/1" },
    { label: "Stats", href: "/projects/1/stats" },
    { label: "C12", href: "/projects/1/stats/C12" },
  ]);
  assert.deepEqual(breadcrumbsFor("/projects/1/qarantine/history", { project: "Camelot QA Lab" }), [
    { label: "Projects", href: "/projects" },
    { label: "Camelot QA Lab", href: "/projects/1" },
    { label: "Qarantine", href: "/projects/1/qarantine" },
    { label: "History", href: "/projects/1/qarantine/history" },
  ]);
  assert.deepEqual(
    breadcrumbsFor("/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333", { project: "Camelot QA Lab" }),
    [
      { label: "Projects", href: "/projects" },
      { label: "Camelot QA Lab", href: "/projects/1" },
      { label: "Qarantine", href: "/projects/1/qarantine" },
      { label: "History", href: "/projects/1/qarantine/history" },
      { label: "Event", href: "/projects/1/qarantine/history/33333333-3333-4333-8333-333333333333" },
    ],
  );
});

test("user and group pages sit under Users", () => {
  assert.deepEqual(
    breadcrumbsFor("/admin/users/11111111-1111-4111-8111-111111111111", { user: "Mira" }),
    [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: "Mira", href: "/admin/users/11111111-1111-4111-8111-111111111111" },
    ],
  );
  assert.deepEqual(
    breadcrumbsFor("/admin/users/groups/22222222-2222-4222-8222-222222222222", { group: "Lab crew" }),
    [
      { label: "Admin", href: "/admin" },
      { label: "Users", href: "/admin/users" },
      { label: "Lab crew", href: "/admin/users/groups/22222222-2222-4222-8222-222222222222" },
    ],
  );
});

test("integration pages sit under Integrations", () => {
  assert.deepEqual(breadcrumbsFor("/admin/integrations"), [
    { label: "Admin", href: "/admin" },
    { label: "Integrations", href: "/admin/integrations" },
  ]);
  assert.deepEqual(
    breadcrumbsFor("/admin/integrations/11111111-1111-4111-8111-111111111111", { integration: "JIRA_1" }),
    [
      { label: "Admin", href: "/admin" },
      { label: "Integrations", href: "/admin/integrations" },
      { label: "JIRA_1", href: "/admin/integrations/11111111-1111-4111-8111-111111111111" },
    ],
  );
});

test("an admin child page sits under Admin", () => {
  assert.deepEqual(breadcrumbsFor("/admin"), [{ label: "Admin", href: "/admin" }]);
  assert.deepEqual(breadcrumbsFor("/admin/logs"), [
    { label: "Admin", href: "/admin" },
    { label: "Logs", href: "/admin/logs" },
  ]);
  assert.deepEqual(breadcrumbsFor("/profile"), [{ label: "Profile", href: "/profile" }]);
  assert.deepEqual(breadcrumbsFor("/users/11111111-1111-4111-8111-111111111111", { user: "Mira" }), [
    { label: "Mira", href: "/users/11111111-1111-4111-8111-111111111111" },
  ]);
});
