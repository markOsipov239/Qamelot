import assert from "node:assert/strict";
import test from "node:test";

import { visibleGroups, visibleUsers } from "./visible-users.js";

const users = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    username: "ann",
    displayName: "Ann",
    avatar: "",
    roleScope: "Project 1 admin",
    globalAdmin: false,
    superadmin: false,
    projectIds: [1],
    adminProjectIds: [1],
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    username: "bob",
    displayName: "Bob",
    avatar: "",
    roleScope: "Project 2 guest",
    globalAdmin: false,
    superadmin: false,
    projectIds: [2],
    adminProjectIds: [],
  },
];

const projectAdmin = {
  superadmin: false,
  globalAdmin: false,
  projectIds: [1],
  workerProjectIds: [1],
  memberProjectIds: [1],
};

test("админ проекта видит только пользователей своих проектов", () => {
  const visible = visibleUsers(users, projectAdmin);
  assert.deepEqual(
    visible.map((user) => user.username),
    ["ann"],
  );
});

test("админ проекта видит группы своих проектов", () => {
  const groups = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Lab",
      memberIds: [],
      globalAdmin: false,
      projects: [{ projectId: 1, role: "guest" as const }],
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Other",
      memberIds: [],
      globalAdmin: false,
      projects: [{ projectId: 2, role: "admin" as const }],
    },
  ];
  assert.deepEqual(
    visibleGroups(groups, projectAdmin).map((group) => group.name),
    ["Lab"],
  );
});
