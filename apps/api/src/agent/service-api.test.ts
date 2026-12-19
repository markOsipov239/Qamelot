import assert from "node:assert/strict";
import test from "node:test";

import type { DirectoryUser, GroupRecord, Project } from "@qamelot/contracts";
import type { Pool } from "pg";

import type { OpenSession } from "../auth/auth.service.js";
import { DirectoryStore } from "../directory/directory.store.js";
import { LogFile } from "../logs/log-file.js";
import { ServiceApi } from "./service-api.js";

const admin: OpenSession = {
  userId: "user-1",
  rules: "be brief",
  user: {
    id: "11111111-1111-4111-8111-111111111111",
    username: "admin",
    displayName: "Admin",
    avatar: "",
    effectiveRole: { scope: "global", roleKey: "superadmin" },
    access: { superadmin: true, globalAdmin: true, projectIds: [], workerProjectIds: [], memberProjectIds: [] },
  },
};

const member: OpenSession = {
  userId: "user-2",
  rules: "",
  user: {
    id: "22222222-2222-4222-8222-222222222222",
    username: "mira",
    displayName: "Mira",
    avatar: "",
    effectiveRole: null,
    access: {
      superadmin: false,
      globalAdmin: false,
      projectIds: [],
      workerProjectIds: [],
      memberProjectIds: [1],
    },
  },
};

function apiWith(projects: Project[]) {
  const created: Project[] = [];
  const directory = {
    async listProjects() {
      return [...projects, ...created];
    },
    async createProject(input: Omit<Project, "id">) {
      const project = { id: 4, ...input };
      created.push(project);
      return project;
    },
    async deleteProject(id: number) {
      const index = created.findIndex((project) => project.id === id);
      if (index === -1 && !projects.some((project) => project.id === id)) {
        return false;
      }
      if (index !== -1) {
        created.splice(index, 1);
      }
      return true;
    },
    async listUsers() {
      return [] as DirectoryUser[];
    },
    async listGroups() {
      return [] as GroupRecord[];
    },
  } as unknown as DirectoryStore;
  const api = new ServiceApi({
    auth: { saveRules: async (_token: string, rules: string) => rules } as never,
    directory,
    agent: {
      async settings() {
        return {
          chatModel: "qwen",
          embeddingModel: "",
          rules: "",
          hardcodedRules: "",
          crownRules: "",
          configured: true,
        };
      },
      async saveRules(rules: string) {
        return {
          chatModel: "qwen",
          embeddingModel: "",
          rules,
          hardcodedRules: "",
          crownRules: "",
          configured: true,
        };
      },
    },
    pool: { query: async () => ({}) } as unknown as Pool,
    databaseUrl: "postgresql://qamelot:secret@postgres:5432/qamelot",
    logs: { read: async () => [] } as unknown as LogFile,
    filters: {
      async create() {
        return {
          id: "11111111-1111-4111-8111-111111111111",
          scope: "logs",
          name: "Disk errors",
          authorId: "admin",
          authorName: "Arthur Pendragon",
          payload: { q: "disk", levels: ["error"], limit: 500 },
          expiresAt: "2026-12-20T00:00:00.000Z",
          path: "/admin/logs?filter=11111111-1111-4111-8111-111111111111",
        };
      },
      async get() {
        return null;
      },
    } as never,
  });
  return { api, created };
}

test("участник видит только доступные проекты", async () => {
  const { api } = apiWith([
    { id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "" },
    { id: 2, name: "Hidden", description: "", avatar: "", rules: "" },
  ]);
  const result = await api.call(member, "token", "list_projects", "{}");
  assert.deepEqual(result, {
    status: 200,
    body: { projects: [{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "" }] },
  });
});

test("создание проекта без глобальной роли отклоняется", async () => {
  const { api, created } = apiWith([]);
  const result = await api.call(member, "token", "create_project", '{"name":"Lab"}');
  assert.deepEqual(result, { status: 403, body: { message: "Global admin only" } });
  assert.deepEqual(created, []);
});

test("глобальный админ создаёт проект через инструмент API", async () => {
  const { api, created } = apiWith([]);
  const result = await api.call(admin, "token", "create_project", '{"name":"Lab"}');
  assert.deepEqual(result, {
    status: 200,
    body: { id: 4, name: "Lab", description: "", avatar: "", rules: "" },
  });
  assert.deepEqual(created, [{ id: 4, name: "Lab", description: "", avatar: "", rules: "" }]);
});

test("удаление проекта принимает имя, если номер не передан", async () => {
  const { api, created } = apiWith([]);
  await api.call(admin, "token", "create_project", '{"name":"Lab"}');
  const result = await api.call(admin, "token", "delete_project", '{"name":"Lab"}');
  assert.deepEqual(result, { status: 200, body: { ok: true } });
  assert.deepEqual(created, []);
});

test("поиск логов сохраняет фильтр и возвращает его id и путь", async () => {
  const { api } = apiWith([]);
  const result = await api.call(
    admin,
    "token",
    "save_search_filter",
    '{"name":"Disk errors","payload":{"q":"disk","levels":["error"]}}',
  );
  assert.deepEqual(result, {
    status: 200,
    body: {
      id: "11111111-1111-4111-8111-111111111111",
      scope: "logs",
      name: "Disk errors",
      authorId: "admin",
      authorName: "Arthur Pendragon",
      payload: { q: "disk", levels: ["error"], limit: 500 },
      expiresAt: "2026-12-20T00:00:00.000Z",
      path: "/admin/logs?filter=11111111-1111-4111-8111-111111111111",
    },
  });
});

test("участник не сохраняет фильтр логов", async () => {
  const { api } = apiWith([]);
  assert.deepEqual(await api.call(member, "token", "save_search_filter", '{"name":"Disk errors","payload":{"q":"disk"}}'), {
    status: 403,
    body: { message: "Global admin only" },
  });
});

test("неизвестный инструмент не исполняется", async () => {
  const { api } = apiWith([]);
  assert.deepEqual(await api.call(admin, "token", "drop_database", "{}"), {
    status: 404,
    body: { message: "Unknown tool" },
  });
});
