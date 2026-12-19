import assert from "node:assert/strict";
import test from "node:test";

import { superadminRoleKey, type RoleAssignment } from "@qamelot/contracts";

import { AuthService, InvalidCredentialsError } from "./auth.service.js";
import type { AuthStore } from "./auth.store.js";
import { hashSessionToken } from "./token.js";

const now = new Date("2026-01-01T00:00:00Z");

const globalAdmin: RoleAssignment = {
  scope: "global",
  roleKey: superadminRoleKey,
  groupId: null,
  projectId: null,
};

const projectViewer: RoleAssignment = {
  scope: "project",
  roleKey: "viewer",
  groupId: null,
  projectId: 1,
};

function memoryStore(): AuthStore & {
  sessions: Map<string, { userId: string; expiresAt: Date }>;
} {
  const users = [
    {
      id: "user-1",
      username: "admin",
      passwordHash: "admin",
      assignments: [projectViewer, globalAdmin],
    },
  ];
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();
  return {
    sessions,
    async findLocalUser(username) {
      const user = users.find((item) => item.username === username);
      return user
        ? { id: user.id, username: user.username, passwordHash: user.passwordHash }
        : null;
    },
    async createSession(userId, tokenHash, expiresAt) {
      sessions.set(tokenHash, { userId, expiresAt });
    },
    async findSession(tokenHash, instant) {
      const session = sessions.get(tokenHash);
      if (!session || session.expiresAt <= instant) {
        return null;
      }
      const user = users.find((item) => item.id === session.userId);
      return user
        ? {
            userId: user.id,
            username: user.username,
            displayName: user.username,
            avatar: "",
            rules: "",
            assignments: user.assignments,
            memberProjectIds: [],
          }
        : null;
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
    async saveUserRules() {},
  };
}

function service(store: AuthStore): AuthService {
  return new AuthService(store, { verify: async (password, stored) => password === stored }, () => now);
}

test("вход открывает сессию и оставляет глобальную роль", async () => {
  const store = memoryStore();
  const result = await service(store).login("admin", "admin");
  assert.equal(result.user.username, "admin");
  assert.equal(result.user.id, "user-1");
  assert.equal(result.user.displayName, "admin");
  assert.deepEqual(result.user.effectiveRole, { scope: "global", roleKey: superadminRoleKey });
  assert.deepEqual(result.user.access, {
    superadmin: true,
    globalAdmin: true,
    projectIds: [],
    workerProjectIds: [],
    memberProjectIds: [],
  });
  assert.equal(store.sessions.size, 1);
});

test("неверный пароль и неизвестный логин одинаково отклоняются", async () => {
  const store = memoryStore();
  await assert.rejects(() => service(store).login("admin", "wrong"), InvalidCredentialsError);
  await assert.rejects(() => service(store).login("missing", "admin"), InvalidCredentialsError);
  assert.equal(store.sessions.size, 0);
});

test("протухшая сессия и выход закрывают доступ", async () => {
  const store = memoryStore();
  const auth = service(store);
  const result = await auth.login("admin", "admin");
  assert.ok(await auth.currentUser(result.token));

  const saved = store.sessions.get(hashSessionToken(result.token));
  assert.ok(saved);
  saved.expiresAt = new Date(0);
  assert.equal(await auth.currentUser(result.token), null);

  saved.expiresAt = result.expiresAt;
  await auth.logout(result.token);
  assert.equal(await auth.currentUser(result.token), null);
});
