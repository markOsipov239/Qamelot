import assert from "node:assert/strict";
import test from "node:test";

import type { Access } from "./roles.js";
import {
  applyGroupGrantChanges,
  applyUserRoleChanges,
  canManageGroup,
  roleScopeLabel,
} from "./users.js";

const superadmin: Access = {
  superadmin: true,
  globalAdmin: true,
  projectIds: [],
  workerProjectIds: [],
  memberProjectIds: [],
};

const globalAdmin: Access = {
  superadmin: false,
  globalAdmin: true,
  projectIds: [],
  workerProjectIds: [],
  memberProjectIds: [],
};

const projectAdmin: Access = {
  superadmin: false,
  globalAdmin: false,
  projectIds: [1],
  workerProjectIds: [1],
  memberProjectIds: [1],
};

test("role scope lists global and project roles", () => {
  assert.equal(
    roleScopeLabel({
      superadmin: false,
      globalAdmin: true,
      projects: [{ projectId: 2, role: "guest" }],
    }),
    "Global admin · Project 2 guest",
  );
  assert.equal(roleScopeLabel({ superadmin: false, globalAdmin: false, projects: [] }), "No roles");
});

test("a project admin changes only roles on their projects", () => {
  const next = applyUserRoleChanges(
    {
      superadmin: false,
      globalAdmin: false,
      projects: [
        { projectId: 1, role: "guest" },
        { projectId: 2, role: "admin" },
      ],
    },
    {
      globalAdmin: true,
      projects: [
        { projectId: 1, role: "worker" },
        { projectId: 2, role: "guest" },
      ],
    },
    projectAdmin,
  );
  assert.deepEqual(next, {
    superadmin: false,
    globalAdmin: false,
    projects: [
      { projectId: 1, role: "worker" },
      { projectId: 2, role: "admin" },
    ],
  });
});

test("only a superadmin revokes global admin", () => {
  const current = { superadmin: false, globalAdmin: true, projects: [] };
  assert.equal(applyUserRoleChanges(current, { globalAdmin: false, projects: [] }, globalAdmin).globalAdmin, true);
  assert.equal(applyUserRoleChanges(current, { globalAdmin: false, projects: [] }, superadmin).globalAdmin, false);
});

test("a project admin manages a group that stays inside their projects", () => {
  assert.equal(canManageGroup(projectAdmin, { globalAdmin: false, projects: [{ projectId: 1, role: "guest" }] }), true);
  assert.equal(canManageGroup(projectAdmin, { globalAdmin: true, projects: [] }), false);
  assert.equal(
    canManageGroup(projectAdmin, { globalAdmin: false, projects: [{ projectId: 2, role: "admin" }] }),
    false,
  );
});

test("group grants keep roles the actor cannot change", () => {
  const next = applyGroupGrantChanges(
    {
      globalAdmin: false,
      projects: [
        { projectId: 1, role: "guest" },
        { projectId: 2, role: "admin" },
      ],
    },
    { globalAdmin: true, projects: [{ projectId: 1, role: "worker" }] },
    projectAdmin,
  );
  assert.deepEqual(next, {
    globalAdmin: false,
    projects: [
      { projectId: 1, role: "worker" },
      { projectId: 2, role: "admin" },
    ],
  });
});
