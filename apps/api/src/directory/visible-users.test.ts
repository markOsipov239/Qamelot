import assert from "node:assert/strict";
import test from "node:test";

import { visibleUsers } from "./visible-users.js";

const users = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    username: "ann",
    globalAdmin: false,
    superadmin: false,
    projectIds: [1],
    adminProjectIds: [1],
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    username: "bob",
    globalAdmin: false,
    superadmin: false,
    projectIds: [2],
    adminProjectIds: [],
  },
];

test("админ проекта видит только пользователей своих проектов", () => {
  const visible = visibleUsers(users, {
    superadmin: false,
    globalAdmin: false,
    projectIds: [1],
    memberProjectIds: [],
  });
  assert.deepEqual(
    visible.map((user) => user.username),
    ["ann"],
  );
});
