import assert from "node:assert/strict";
import test from "node:test";

import type { SuperadminStore } from "./auth.store.js";
import { ensureSuperadmin } from "./superadmin.js";

test("суперадмин создаётся один раз и пароль повторно не перезаписывается", async () => {
  const created: string[] = [];
  const store: SuperadminStore = {
    async findLocalUser(username) {
      return created.includes(username) ? { id: "user-1" } : null;
    },
    async createLocalSuperadmin(input) {
      created.push(input.username);
      assert.equal(input.passwordHash, "hashed:admin");
    },
  };

  const first = await ensureSuperadmin(
    store,
    { username: "admin", password: "admin" },
    async (password) => `hashed:${password}`,
  );
  const second = await ensureSuperadmin(
    store,
    { username: "admin", password: "changed" },
    async () => {
      throw new Error("повторный хеш не нужен");
    },
  );

  assert.deepEqual(created, ["admin"]);
  assert.equal(first.created, true);
  assert.equal(second.created, false);
});
