import assert from "node:assert/strict";
import test from "node:test";

import type { CurrentUser } from "@qamelot/contracts";

import { appUser } from "./user.ts";

const superadmin: CurrentUser = {
  id: "11111111-1111-4111-8111-111111111111",
  username: "admin",
  displayName: "Admin",
  avatar: "",
  effectiveRole: { scope: "global", roleKey: "superadmin" },
  access: {
    superadmin: true,
    globalAdmin: true,
    projectIds: [],
    workerProjectIds: [],
    memberProjectIds: [],
  },
};

const member: CurrentUser = {
  id: "22222222-2222-4222-8222-222222222222",
  username: "mira",
  displayName: "Mira",
  avatar: "",
  effectiveRole: { scope: "project", roleKey: "guest" },
  access: {
    superadmin: false,
    globalAdmin: false,
    projectIds: [],
    workerProjectIds: [],
    memberProjectIds: [1],
  },
};

test("the top bar uses the display name stored for the account", () => {
  assert.deepEqual(appUser(superadmin), {
    id: superadmin.id,
    username: "admin",
    displayName: "Admin",
    avatar: "",
    isSuperadmin: true,
    access: superadmin.access,
  });
});

test("any other account keeps the display name stored in the database", () => {
  assert.deepEqual(appUser(member), {
    id: member.id,
    username: "mira",
    displayName: "Mira",
    avatar: "",
    isSuperadmin: false,
    access: member.access,
  });
});
