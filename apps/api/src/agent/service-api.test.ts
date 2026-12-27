import assert from "node:assert/strict";
import test from "node:test";

import {
  blockedTestHistoryMatches,
  blockedTestMatchesSearch,
  defaultTestcaseFieldSections,
  type BlockedTest,
  type BlockedTestHistoryItem,
  type DirectoryUser,
  type GroupRecord,
  type Project,
  type Testrun,
  type TestrunListQuery,
} from "@qamelot/contracts";
import type { Pool } from "pg";

import type { OpenSession } from "../auth/auth.service.js";
import { DirectoryStore } from "../directory/directory.store.js";
import { LogFile } from "../logs/log-file.js";
import { ServiceApi } from "./service-api.js";

const testcaseFieldSettings = {
  testcaseFieldSections: defaultTestcaseFieldSections.map((section) => ({ ...section })),
  testcaseCustomFields: [],
  testcaseTeamOptions: [],
  testcaseTagOptions: [],
};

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

const finishedRun: Testrun = {
  id: "6178000303",
  projectId: 1,
  status: "FINISHED",
  branch: "main",
  commit: "9f8e7d6",
  environment: "prod",
  retries: 1,
  parallelThreads: 4,
  params: [],
  tags: ["smoke"],
  runners: [],
  testsCount: 1200,
  successCount: 1100,
  failsCount: 80,
  createdAt: "2026-12-19T16:02:00.000Z",
  startedAt: "2026-12-19T16:02:00.000Z",
  endedAt: "2026-12-19T17:06:00.000Z",
  durationMs: 3_840_000,
};

const blockedLogin: BlockedTest = {
  id: "8471132e-da41-4471-8476-b78adbc4265f",
  projectId: 1,
  fullName: "com.lab.LoginTest.shouldOpenDashboard",
  shortName: "shouldOpenDashboard",
  testcaseId: "C12",
  tmsTask: "QAAUTO-76",
  comment: "Flaky on CI, waiting for QAAUTO-76",
  branchFilter: "feat\nmain",
  team: "core",
  allowTrialRuns: true,
  blockDate: "2026-12-19T17:39:59.000Z",
  commentAuthorId: "user-1",
  commentAuthorName: "Arthur Pendragon",
};

const otherBlocked: BlockedTest = {
  ...blockedLogin,
  id: "11111111-1111-4111-8111-111111111112",
  fullName: "com.lab.SearchTest.shouldFind",
  shortName: "shouldFind",
  testcaseId: "C99",
  tmsTask: "",
  team: "search",
};

const loginBlockEvent: BlockedTestHistoryItem = {
  id: "33333333-3333-4333-8333-333333333333",
  projectId: 1,
  date: "2026-12-19T17:39:59.000Z",
  event: "block",
  authorId: "user-1",
  authorName: "Arthur Pendragon",
  blockedTest: blockedLogin,
};

const loginEditEvent: BlockedTestHistoryItem = {
  ...loginBlockEvent,
  id: "33333333-3333-4333-8333-333333333334",
  date: "2026-12-19T18:10:00.000Z",
  event: "edit",
};

const otherBlockEvent: BlockedTestHistoryItem = {
  id: "33333333-3333-4333-8333-333333333335",
  projectId: 1,
  date: "2026-12-18T12:00:00.000Z",
  event: "block",
  authorId: "user-1",
  authorName: "Arthur Pendragon",
  blockedTest: otherBlocked,
};

function apiWith(projects: Project[], runs: Testrun[] = [finishedRun]) {
  const listed: { projectId: number; query: TestrunListQuery }[] = [];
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
    testruns: {
      async projectExists(projectId: number) {
        return [...projects, ...created].some((project) => project.id === projectId);
      },
      async list(projectId: number, query: TestrunListQuery) {
        listed.push({ projectId, query });
        const matched = runs.filter((run) => {
          if (run.projectId !== projectId) {
            return false;
          }
          if (query.statuses.length > 0 && !query.statuses.includes(run.status)) {
            return false;
          }
          if (query.branch && run.branch !== query.branch) {
            return false;
          }
          return true;
        });
        return { testruns: matched.slice(query.skip, query.skip + query.limit), hasMore: matched.length > query.skip + query.limit };
      },
    },
    blockedTests: {
      async projectExists(projectId: number) {
        return [...projects, ...created].some((project) => project.id === projectId);
      },
      async list(projectId: number, skipTrials = false, q = "", task = "") {
        return [blockedLogin, otherBlocked].filter((test) => {
          if (test.projectId !== projectId) {
            return false;
          }
          if (skipTrials && test.allowTrialRuns) {
            return false;
          }
          return blockedTestMatchesSearch(test, q, task);
        });
      },
      async history(projectId: number) {
        return [loginEditEvent, loginBlockEvent, otherBlockEvent].filter((item) => item.projectId === projectId);
      },
      async get(projectId: number, id: string) {
        return [blockedLogin, otherBlocked].find((test) => test.projectId === projectId && test.id === id) ?? null;
      },
    },
  });
  return { api, created, listed };
}

test("участник видит только доступные проекты", async () => {
  const { api } = apiWith([
    { id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
    { id: 2, name: "Hidden", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
  ]);
  const result = await api.call(member, "token", "list_projects", "{}");
  assert.deepEqual(result, {
    status: 200,
    body: { projects: [{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }] },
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
    body: { id: 4, name: "Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
  });
  assert.deepEqual(created, [{ id: 4, name: "Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }]);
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

test("поиск тестранов отдаёт прогоны проекта по фильтру", async () => {
  const { api, listed } = apiWith([{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }]);
  const result = await api.call(admin, "token", "list_testruns", '{"projectId":1,"statuses":["FINISHED"],"limit":1}');
  assert.deepEqual(result, { status: 200, body: { testruns: [finishedRun], hasMore: false } });
  assert.deepEqual(listed, [
    {
      projectId: 1,
      query: {
        statuses: ["FINISHED"],
        branch: undefined,
        commit: undefined,
        environment: undefined,
        tag: undefined,
        skip: 0,
        limit: 1,
      },
    },
  ]);
});

test("участник не ищет тестраны чужого проекта", async () => {
  const { api, listed } = apiWith([
    { id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
    { id: 2, name: "Hidden", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
  ]);
  assert.deepEqual(await api.call(member, "token", "list_testruns", '{"projectId":2}'), {
    status: 403,
    body: { message: "Project member only" },
  });
  assert.deepEqual(listed, []);
});

test("поиск тестранов без проекта отклоняется", async () => {
  const { api, listed } = apiWith([]);
  assert.deepEqual(await api.call(admin, "token", "list_testruns", "{}"), {
    status: 400,
    body: { message: "Invalid request" },
  });
  assert.deepEqual(listed, []);
});

test("поиск карантина отдаёт заблокированные тесты по запросу", async () => {
  const { api } = apiWith([{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }]);
  const result = await api.call(admin, "token", "list_blocked_tests", '{"projectId":1,"q":"core"}');
  assert.deepEqual(result, { status: 200, body: { tests: [blockedLogin] } });
});

test("история карантина фильтруется запросом", async () => {
  const { api } = apiWith([{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }]);
  const result = await api.call(admin, "token", "list_blocked_test_history", '{"projectId":1,"q":"C12"}');
  assert.deepEqual(result, { status: 200, body: { events: [loginEditEvent, loginBlockEvent] } });
});

test("связанные события собираются по событию истории", async () => {
  const { api } = apiWith([{ id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings }]);
  const result = await api.call(
    admin,
    "token",
    "list_related_blocked_test_events",
    '{"projectId":1,"eventId":"33333333-3333-4333-8333-333333333333"}',
  );
  assert.deepEqual(result, { status: 200, body: { events: [loginEditEvent, loginBlockEvent] } });
});

test("участник не ищет карантин чужого проекта", async () => {
  const { api } = apiWith([
    { id: 1, name: "Camelot QA Lab", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
    { id: 2, name: "Hidden", description: "", avatar: "", rules: "", autoTestExportEnabled: false, autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"], ...testcaseFieldSettings },
  ]);
  assert.deepEqual(await api.call(member, "token", "list_blocked_tests", '{"projectId":2}'), {
    status: 403,
    body: { message: "Project member only" },
  });
});

test("неизвестный инструмент не исполняется", async () => {
  const { api } = apiWith([]);
  assert.deepEqual(await api.call(admin, "token", "drop_database", "{}"), {
    status: 404,
    body: { message: "Unknown tool" },
  });
});
