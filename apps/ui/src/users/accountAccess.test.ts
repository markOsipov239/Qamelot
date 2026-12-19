import assert from "node:assert/strict";
import test from "node:test";

import { canEditUserAccount, canReadUserRoles } from "./accountAccess.ts";

const member = {
  superadmin: false,
  globalAdmin: false,
  projectIds: [],
  workerProjectIds: [1],
  memberProjectIds: [1],
};

const projectAdmin = {
  ...member,
  projectIds: [1],
};

const globalAdmin = {
  ...member,
  globalAdmin: true,
};

test("a member reads only their own roles and can edit only their own account", () => {
  assert.equal(canReadUserRoles("self", member, "self"), true);
  assert.equal(canReadUserRoles("self", member, "other"), false);
  assert.equal(canEditUserAccount("self", member, "self", true), true);
  assert.equal(canEditUserAccount("self", member, "other", false), false);
});

test("a project admin can open edit when the other user roles are visible", () => {
  assert.equal(canReadUserRoles("admin", projectAdmin, "other"), true);
  assert.equal(canEditUserAccount("admin", projectAdmin, "other", true), true);
  assert.equal(canEditUserAccount("admin", projectAdmin, "other", false), false);
});

test("a global admin can edit another account", () => {
  assert.equal(canEditUserAccount("admin", globalAdmin, "other", false), true);
});
