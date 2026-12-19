import assert from "node:assert/strict";
import test from "node:test";

import type { CurrentUser } from "@qamelot/contracts";

import { appUser, superadminStub } from "./user.ts";

const superadmin: CurrentUser = {
  username: "admin",
  effectiveRole: { scope: "global", roleKey: "superadmin" },
  access: { superadmin: true, globalAdmin: true, projectIds: [], memberProjectIds: [] },
};

const member: CurrentUser = {
  username: "mira",
  effectiveRole: { scope: "project", roleKey: "viewer" },
  access: { superadmin: false, globalAdmin: false, projectIds: [], memberProjectIds: [] },
};

test("superadmin is shown as the Admin stub", () => {
  assert.deepEqual(appUser(superadmin), {
    username: "admin",
    displayName: superadminStub.displayName,
    isSuperadmin: true,
    access: superadmin.access,
  });
});

test("any other account keeps the name stored in the database", () => {
  assert.deepEqual(appUser(member), {
    username: "mira",
    displayName: "mira",
    isSuperadmin: false,
    access: member.access,
  });
});
