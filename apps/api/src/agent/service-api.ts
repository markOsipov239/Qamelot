import {
  canAdminProject,
  canOpenProjectPage,
  canViewProject,
  canManageGroup,
  createUserSchema,
  globalAdminSchema,
  groupGrantSchema,
  groupMemberSchema,
  groupUpdateSchema,
  groupWriteSchema,
  userRolesWriteSchema,
  userWriteSchema,
  logQuerySchema,
  blockedTestHistoryMatches,
  blockedTestListQuerySchema,
  parseProjectId,
  parseTestrunStatuses,
  projectRoles,
  projectWriteSchema,
  relatedBlockedTestEvents,
  rulesSchema,
  searchFilterWriteSchema,
  testrunListDefaultLimit,
  testrunListQuerySchema,
  type AgentSettings,
  type BlockedTest,
  type BlockedTestHistoryItem,
  type Project,
  type Testrun,
  type TestrunListQuery,
} from "@qamelot/contracts";
import type { Pool } from "pg";

import type { OpenSession } from "../auth/auth.service.js";
import { AuthService } from "../auth/auth.service.js";
import { hashPassword } from "../auth/password.js";
import { isDatabaseUnavailable } from "../db/unavailable.js";
import { DirectoryStore, UsernameTakenError } from "../directory/directory.store.js";
import { visibleGroups, visibleUsers } from "../directory/visible-users.js";
import { LogFile } from "../logs/log-file.js";
import { publicDatabaseUrl } from "../ops/database-url.js";
import type { BlockedTestsStore } from "../blocked-tests/blocked-tests.store.js";
import { SearchFilterStore } from "../search/search-filter.store.js";
import type { TestrunsStore } from "../testruns/testruns.store.js";
import type { ApiToolResult } from "./agent.service.js";
import type { ToolDefinition } from "./chat-client.js";

export type { ApiToolResult };

export type ServiceApiDeps = {
  auth: AuthService;
  directory: DirectoryStore;
  agent: {
    settings(): Promise<AgentSettings>;
    saveRules(rules: string): Promise<AgentSettings>;
  };
  pool: Pool;
  databaseUrl: string;
  logs: LogFile;
  filters: SearchFilterStore;
  testruns: Pick<TestrunsStore, "list" | "projectExists">;
  blockedTests: Pick<BlockedTestsStore, "list" | "history" | "get" | "projectExists">;
};

const defaultHistoryDays = 180;
const dayMs = 86_400_000;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const emptyObject = { type: "object", properties: {}, additionalProperties: false };

function tool(name: string, description: string, parameters: Record<string, unknown>): ToolDefinition {
  return { type: "function", function: { name, description, parameters } };
}

export const serviceApiTools: ToolDefinition[] = [
  tool("get_me", "GET /api/v1/auth/me. Returns the current user.", emptyObject),
  tool("get_user_rules", "GET /api/v1/auth/rules. Returns the current user's agent rules.", emptyObject),
  tool("save_user_rules", "PUT /api/v1/auth/rules. Saves the current user's agent rules.", {
    type: "object",
    properties: { rules: { type: "string" } },
    required: ["rules"],
  }),
  tool("get_agent_settings", "GET /api/v1/agent. Returns agent settings and hardcoded rules.", emptyObject),
  tool("save_agent_rules", "PUT /api/v1/agent/rules. Saves global agent rules. Global admin only.", {
    type: "object",
    properties: { rules: { type: "string" } },
    required: ["rules"],
  }),
  tool("list_projects", "GET /api/v1/projects. Lists projects visible to the current user.", emptyObject),
  tool("create_project", "POST /api/v1/projects. Creates a project. Global admin only.", {
    type: "object",
    properties: {
      name: { type: "string" },
      description: { type: "string" },
      avatar: { type: "string" },
      rules: { type: "string" },
    },
    required: ["name"],
  }),
  tool("update_project", "PUT /api/v1/projects/:id. Updates a project. Project admin or global admin. Pass the numeric id, or the project name if the id is unknown.", {
    type: "object",
    properties: {
      id: { type: ["integer", "string"] },
      name: { type: "string" },
      description: { type: "string" },
      avatar: { type: "string" },
      rules: { type: "string" },
    },
  }),
  tool("delete_project", "DELETE /api/v1/projects/:id. Deletes a project. Global admin only. Pass the numeric id, or the project name if the id is unknown.", {
    type: "object",
    properties: {
      id: { type: ["integer", "string"] },
      name: { type: "string" },
    },
  }),
  tool("list_users", "GET /api/v1/users. Lists users visible to the current user.", emptyObject),
  tool("create_user", "POST /api/v1/users. Creates a local user. Global admin only.", {
    type: "object",
    properties: {
      username: { type: "string" },
      password: { type: "string" },
      displayName: { type: "string" },
      avatar: { type: "string" },
    },
    required: ["username", "password"],
  }),
  tool("get_user", "GET /api/v1/users/:id. Returns a user profile without the password.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool("update_user", "PUT /api/v1/users/:id. Updates login, display name, avatar, and optional password. Global admin only.", {
    type: "object",
    properties: {
      id: { type: "string" },
      username: { type: "string" },
      displayName: { type: "string" },
      avatar: { type: "string" },
      password: { type: "string" },
    },
    required: ["id", "username", "displayName"],
  }),
  tool("delete_user", "DELETE /api/v1/users/:id. Deletes a user. Global admin only.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool("get_user_roles", "GET /api/v1/users/:id/roles. Returns roles stored separately from the user profile.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool("set_user_roles", "PUT /api/v1/users/:id/roles. Sets direct global admin and project roles guest, worker, editor or admin. Preserve other direct assignments from get_user_roles.direct.", {
    type: "object",
    properties: {
      id: { type: "string" },
      globalAdmin: { type: "boolean" },
      projects: {
        type: "array",
        items: {
          type: "object",
          properties: {
            projectId: { type: "integer" },
            role: { type: "string", enum: [...projectRoles] },
          },
        },
      },
    },
    required: ["id", "globalAdmin", "projects"],
  }),
  tool("set_global_admin", "PUT /api/v1/users/:id/roles. Grants or revokes global admin.", {
    type: "object",
    properties: {
      id: { type: "string" },
      globalAdmin: { type: "boolean" },
    },
    required: ["id", "globalAdmin"],
  }),
  tool("set_project_admin", "PUT /api/v1/users/:id/roles. Grants or revokes project admin.", {
    type: "object",
    properties: {
      id: { type: "string" },
      projectId: { type: ["integer", "string"] },
      globalAdmin: { type: "boolean" },
    },
    required: ["id", "projectId", "globalAdmin"],
  }),
  tool("list_groups", "GET /api/v1/groups. Lists groups visible to the current user.", emptyObject),
  tool("create_group", "POST /api/v1/groups. Creates a group. Global admin or project admin.", {
    type: "object",
    properties: { name: { type: "string" } },
    required: ["name"],
  }),
  tool("get_group", "GET /api/v1/groups/:id. Returns a group.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool("update_group", "PUT /api/v1/groups/:id. Updates a group name, members, and grants.", {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      memberIds: { type: "array", items: { type: "string" } },
      globalAdmin: { type: "boolean" },
      projects: {
        type: "array",
        items: {
          type: "object",
          properties: {
            projectId: { type: "integer" },
            role: { type: "string", enum: [...projectRoles] },
          },
        },
      },
    },
    required: ["id", "name", "memberIds", "globalAdmin", "projects"],
  }),
  tool("delete_group", "DELETE /api/v1/groups/:id. Deletes a group.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool("add_group_member", "POST /api/v1/groups/:id/members. Adds a user to a group.", {
    type: "object",
    properties: {
      id: { type: "string" },
      userId: { type: "string" },
    },
    required: ["id", "userId"],
  }),
  tool("set_group_grants", "PUT /api/v1/groups/:id. Sets group grants. Project roles are guest, worker, editor or admin.", {
    type: "object",
    properties: {
      id: { type: "string" },
      globalAdmin: { type: "boolean" },
      projects: {
        type: "array",
        items: {
          type: "object",
          properties: {
            projectId: { type: "integer" },
            role: { type: "string", enum: [...projectRoles] },
          },
        },
      },
      projectIds: { type: "array", items: { type: "integer" } },
    },
    required: ["id", "globalAdmin"],
  }),
  tool("get_database", "GET /api/v1/database. Returns the database URL with a hidden password and connection status.", emptyObject),
  tool("get_logs", "GET /api/v1/logs. Returns API log lines. Global admin only while the database is connected.", {
    type: "object",
    properties: {
      q: { type: "string" },
      limit: { type: "integer" },
      levels: { type: "array", items: { type: "string", enum: ["error", "warn", "info"] } },
    },
  }),
  tool(
    "save_search_filter",
    "POST /api/v1/search-filters. Saves a search filter for 24 hours and returns its UUID id, human-readable name, and page path. Give the filter a short human-readable name. Use scope logs when the user asks to find logs: put free text in q and error, warn, or info in levels. Use scope qarantine when the user asks to save a blocked-test search filter: put projectId, free text in q, and an optional task key. Do not invent an id. Do not return matching log lines.",
    {
      type: "object",
      properties: {
        scope: { type: "string", enum: ["logs", "qarantine"] },
        name: { type: "string" },
        payload: {
          type: "object",
          properties: {
            q: { type: "string" },
            levels: { type: "array", items: { type: "string", enum: ["error", "warn", "info"] } },
            limit: { type: "integer" },
            projectId: { type: "integer" },
            task: { type: "string" },
          },
        },
      },
      required: ["name", "payload"],
    },
  ),
  tool("get_search_filter", "GET /api/v1/search-filters/:id. Returns a saved search filter.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
  tool(
    "list_testruns",
    "GET /api/v1/projects/:projectId/testruns. Lists testruns of a project, newest first. Pass projectId, or the project name if the id is unknown. Optional filters: statuses CREATED, PROCESSING, FINISHED, CANCELED, ERROR; branch; commit; environment; tag; skip; limit. A successful testrun is FINISHED with failsCount 0. For the latest matching run use limit 1.",
    {
      type: "object",
      properties: {
        projectId: { type: ["integer", "string"] },
        name: { type: "string" },
        statuses: { type: "array", items: { type: "string", enum: ["CREATED", "PROCESSING", "FINISHED", "CANCELED", "ERROR"] } },
        branch: { type: "string" },
        commit: { type: "string" },
        environment: { type: "string" },
        tag: { type: "string" },
        skip: { type: "integer" },
        limit: { type: "integer" },
      },
    },
  ),
  tool(
    "list_blocked_tests",
    "GET /api/v1/projects/:projectId/blocked-tests. Lists blocked tests in qarantine. Pass projectId, or the project name if the id is unknown. Optional filters: q for search chips, task for a tracker key, skipTrials.",
    {
      type: "object",
      properties: {
        projectId: { type: ["integer", "string"] },
        name: { type: "string" },
        q: { type: "string" },
        task: { type: "string" },
        skipTrials: { type: "boolean" },
      },
    },
  ),
  tool(
    "list_blocked_test_history",
    "GET /api/v1/projects/:projectId/blocked-tests/history. Lists block, edit, and unblock events, newest first. Pass projectId, or the project name if the id is unknown. Optional q filters the events. Optional days keeps events from the last N days and defaults to 180.",
    {
      type: "object",
      properties: {
        projectId: { type: ["integer", "string"] },
        name: { type: "string" },
        q: { type: "string" },
        days: { type: "integer" },
      },
    },
  ),
  tool(
    "list_related_blocked_test_events",
    "Related qarantine events for one blocked test. Pass projectId, or the project name if the id is unknown, and one of eventId, testId, testcaseId, or fullName. Related events share the testcase id, full name, or short name. Optional q and days filter the related events; days defaults to 180.",
    {
      type: "object",
      properties: {
        projectId: { type: ["integer", "string"] },
        name: { type: "string" },
        eventId: { type: "string" },
        testId: { type: "string" },
        testcaseId: { type: "string" },
        fullName: { type: "string" },
        q: { type: "string" },
        days: { type: "integer" },
      },
    },
  ),
];

function ok(body: unknown): ApiToolResult {
  return { status: 200, body };
}

function fail(status: number, message: string): ApiToolResult {
  return { status, body: { message } };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function readProjectId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    return parseProjectId(value);
  }
  return null;
}

async function resolveProject(
  directory: DirectoryStore,
  args: Record<string, unknown>,
): Promise<Project | null> {
  const projects = await directory.listProjects();
  const id = readProjectId(args.projectId) ?? readProjectId(args.id);
  if (id != null) {
    return projects.find((project) => project.id === id) ?? null;
  }
  const name =
    typeof args.name === "string" && args.name.trim()
      ? args.name.trim()
      : typeof args.projectId === "string" && args.projectId.trim()
        ? args.projectId.trim()
        : typeof args.id === "string"
          ? args.id.trim()
          : "";
  if (!name) {
    return null;
  }
  const matches = projects.filter((project) => project.name === name);
  return matches.length === 1 ? matches[0] ?? null : null;
}

function missingProject(args: Record<string, unknown>): ApiToolResult {
  const unnamed =
    readProjectId(args.projectId) == null &&
    readProjectId(args.id) == null &&
    typeof args.name !== "string" &&
    typeof args.id !== "string" &&
    typeof args.projectId !== "string";
  return unnamed ? fail(400, "Invalid request") : fail(404, "Project not found");
}

function testrunListArgs(args: Record<string, unknown>): TestrunListQuery | null {
  const statuses = Array.isArray(args.statuses)
    ? parseTestrunStatuses(args.statuses.filter((item): item is string => typeof item === "string").join(","))
    : parseTestrunStatuses(typeof args.statuses === "string" ? args.statuses : undefined);
  const parsed = testrunListQuerySchema.safeParse({
    statuses,
    branch: typeof args.branch === "string" && args.branch ? args.branch : undefined,
    commit: typeof args.commit === "string" && args.commit ? args.commit : undefined,
    environment: typeof args.environment === "string" && args.environment ? args.environment : undefined,
    tag: typeof args.tag === "string" && args.tag ? args.tag : undefined,
    skip: typeof args.skip === "number" ? args.skip : args.skip ? Number(args.skip) : 0,
    limit: typeof args.limit === "number" ? args.limit : args.limit ? Number(args.limit) : testrunListDefaultLimit,
  });
  return parsed.success ? parsed.data : null;
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readDays(value: unknown): number {
  const days = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : defaultHistoryDays;
  return Number.isInteger(days) && days > 0 ? days : defaultHistoryDays;
}

function historyEventInDayWindow(date: string, days: number, now = Date.now()): boolean {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) {
    return false;
  }
  return time >= now - days * dayMs && time <= now;
}

function filterHistory(events: readonly BlockedTestHistoryItem[], q: string, days: number): BlockedTestHistoryItem[] {
  return events.filter((item) => historyEventInDayWindow(item.date, days) && blockedTestHistoryMatches(item, q));
}

function relatedSeed(
  args: Record<string, unknown>,
  events: readonly BlockedTestHistoryItem[],
  current: BlockedTest | null,
): Pick<BlockedTest, "testcaseId" | "fullName" | "shortName"> | null {
  const eventId = readText(args.eventId);
  if (eventId) {
    return events.find((item) => item.id === eventId)?.blockedTest ?? null;
  }
  if (current) {
    return current;
  }
  const testcaseId = readText(args.testcaseId);
  const fullName = readText(args.fullName);
  if (!testcaseId && !fullName) {
    return null;
  }
  return { testcaseId, fullName, shortName: fullName.split(/[.#/]/).filter(Boolean).at(-1) ?? fullName };
}

function projectWrite(input: Record<string, unknown>, current?: Project) {
  return projectWriteSchema.safeParse({
    name: input.name ?? current?.name,
    description: input.description ?? current?.description ?? "",
    avatar: input.avatar ?? current?.avatar ?? "",
    rules: input.rules ?? current?.rules ?? "",
    autoTestExportEnabled: current?.autoTestExportEnabled,
    autoTestExportFields: current?.autoTestExportFields,
    testcaseFieldSections: current?.testcaseFieldSections,
    testcaseCustomFields: current?.testcaseCustomFields,
    testcaseTeamOptions: current?.testcaseTeamOptions,
    testcaseTagOptions: current?.testcaseTagOptions,
  });
}

export class ServiceApi {
  constructor(private readonly deps: ServiceApiDeps) {}

  tools(): ToolDefinition[] {
    return serviceApiTools;
  }

  async call(session: OpenSession, token: string, name: string, rawArgs: string): Promise<ApiToolResult> {
    let parsed: unknown = {};
    try {
      parsed = rawArgs.trim() ? JSON.parse(rawArgs) : {};
    } catch {
      return fail(400, "Invalid request");
    }
    const args = asRecord(parsed);
    try {
      return await this.dispatch(session, token, name, args);
    } catch (error) {
      if (isDatabaseUnavailable(error)) {
        return fail(503, "Database unavailable");
      }
      const message = error instanceof Error ? error.message : "Request failed";
      return fail(500, message);
    }
  }

  private async dispatch(
    session: OpenSession,
    token: string,
    name: string,
    args: Record<string, unknown>,
  ): Promise<ApiToolResult> {
    const access = session.user.access;
    switch (name) {
      case "get_me":
        return ok(session.user);
      case "get_user_rules":
        return ok({ rules: session.rules });
      case "save_user_rules": {
        const parsed = rulesSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        const rules = await this.deps.auth.saveRules(token, parsed.data.rules);
        return rules === null ? fail(401, "Unauthorized") : ok({ rules });
      }
      case "get_agent_settings":
        return ok(await this.deps.agent.settings());
      case "save_agent_rules": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = rulesSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok(await this.deps.agent.saveRules(parsed.data.rules));
      }
      case "list_projects": {
        const projects = await this.deps.directory.listProjects();
        return ok({
          projects: access.globalAdmin
            ? projects
            : projects.filter((project) => canViewProject(access, project.id)),
        });
      }
      case "create_project": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = projectWrite(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok(await this.deps.directory.createProject(parsed.data));
      }
      case "update_project": {
        const current = await resolveProject(this.deps.directory, args);
        if (!current) {
          return missingProject(args);
        }
        const id = current.id;
        if (!canAdminProject(access, id)) {
          return fail(403, "Project admin only");
        }
        const parsed = projectWrite(args, current);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        const project = await this.deps.directory.updateProject(id, parsed.data);
        return project ? ok(project) : fail(404, "Project not found");
      }
      case "delete_project": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const current = await resolveProject(this.deps.directory, args);
        if (!current) {
          return missingProject(args);
        }
        const deleted = await this.deps.directory.deleteProject(current.id);
        return deleted ? ok({ ok: true }) : fail(404, "Project not found");
      }
      case "list_users": {
        if (!canOpenProjectPage(access)) {
          return fail(403, "Project admin only");
        }
        return ok({ users: visibleUsers(await this.deps.directory.listUsers(), access) });
      }
      case "create_user": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = createUserSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        try {
          return ok(
            await this.deps.directory.createLocalUser(
              parsed.data.username,
              await hashPassword(parsed.data.password),
              parsed.data.displayName,
              parsed.data.avatar,
            ),
          );
        } catch (error) {
          if (error instanceof UsernameTakenError) {
            return fail(400, error.message);
          }
          throw error;
        }
      }
      case "get_user": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        if (!canOpenProjectPage(access) && args.id !== session.userId) {
          return fail(403, "Project admin only");
        }
        const profile = await this.deps.directory.getUser(args.id);
        return profile ? ok(profile) : fail(404, "User not found");
      }
      case "update_user": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = userWriteSchema.safeParse(args);
        if (!parsed.success || typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        try {
          const password = parsed.data.password?.trim() ? await hashPassword(parsed.data.password) : undefined;
          const profile = await this.deps.directory.updateUser(args.id, parsed.data, password);
          return profile ? ok(profile) : fail(404, "User not found");
        } catch (error) {
          if (error instanceof UsernameTakenError) {
            return fail(400, error.message);
          }
          throw error;
        }
      }
      case "delete_user": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        if (args.id === session.userId) {
          return fail(400, "You cannot delete your own account");
        }
        const roles = await this.deps.directory.getUserRoles(args.id);
        if (!roles) {
          return fail(404, "User not found");
        }
        if (roles.superadmin) {
          return fail(403, "Superadmin cannot be deleted");
        }
        const deleted = await this.deps.directory.deleteUser(args.id);
        return deleted ? ok({ ok: true }) : fail(404, "User not found");
      }
      case "get_user_roles": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const roles = await this.deps.directory.getUserRoles(args.id);
        return roles ? ok(roles) : fail(404, "User not found");
      }
      case "set_user_roles": {
        if (!canOpenProjectPage(access)) {
          return fail(403, "Project admin only");
        }
        const parsed = userRolesWriteSchema.safeParse(args);
        if (!parsed.success || typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const roles = await this.deps.directory.setUserRoles(args.id, parsed.data, access);
        return roles ? ok(roles) : fail(404, "User not found");
      }
      case "set_global_admin": {
        const parsed = globalAdminSchema.safeParse(args);
        if (!parsed.success || typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        if (!parsed.data.globalAdmin && !access.superadmin) {
          return fail(403, "Superadmin only");
        }
        if (parsed.data.globalAdmin && !access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        await this.deps.directory.setGlobalAdmin(args.id, parsed.data.globalAdmin);
        return ok({ ok: true });
      }
      case "set_project_admin": {
        const projectId = readProjectId(args.projectId);
        const parsed = globalAdminSchema.safeParse(args);
        if (!parsed.success || typeof args.id !== "string" || !args.id || projectId == null) {
          return fail(400, "Invalid request");
        }
        if (!canAdminProject(access, projectId)) {
          return fail(403, "Project admin only");
        }
        await this.deps.directory.setProjectAdmin(args.id, projectId, parsed.data.globalAdmin);
        return ok({ ok: true });
      }
      case "list_groups": {
        if (!canOpenProjectPage(access)) {
          return fail(403, "Project admin only");
        }
        return ok({ groups: visibleGroups(await this.deps.directory.listGroups(), access) });
      }
      case "create_group": {
        if (!canOpenProjectPage(access)) {
          return fail(403, "Project admin only");
        }
        const parsed = groupWriteSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok(await this.deps.directory.createGroup(parsed.data.name));
      }
      case "get_group": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const group = await this.deps.directory.getGroup(args.id);
        if (!group) {
          return fail(404, "Group not found");
        }
        if (!visibleGroups([group], access).some((item) => item.id === group.id)) {
          return fail(403, "Project admin only");
        }
        return ok(group);
      }
      case "update_group": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const current = await this.deps.directory.getGroup(args.id);
        if (!current) {
          return fail(404, "Group not found");
        }
        if (!canManageGroup(access, current)) {
          return fail(403, "You cannot edit this group");
        }
        const parsed = groupUpdateSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        const group = await this.deps.directory.updateGroup(args.id, parsed.data, access);
        return group ? ok(group) : fail(404, "Group not found");
      }
      case "delete_group": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const current = await this.deps.directory.getGroup(args.id);
        if (!current) {
          return fail(404, "Group not found");
        }
        if (!canManageGroup(access, current)) {
          return fail(403, "You cannot delete this group");
        }
        const deleted = await this.deps.directory.deleteGroup(args.id);
        return deleted ? ok({ ok: true }) : fail(404, "Group not found");
      }
      case "add_group_member": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const current = await this.deps.directory.getGroup(args.id);
        if (!current) {
          return fail(404, "Group not found");
        }
        if (!canManageGroup(access, current)) {
          return fail(403, "You cannot edit this group");
        }
        const parsed = groupMemberSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        await this.deps.directory.addGroupMember(args.id, parsed.data.userId);
        return ok({ ok: true });
      }
      case "set_group_grants": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const current = await this.deps.directory.getGroup(args.id);
        if (!current) {
          return fail(404, "Group not found");
        }
        if (!canManageGroup(access, current)) {
          return fail(403, "You cannot edit this group");
        }
        const projects = Array.isArray(args.projects)
          ? args.projects
          : Array.isArray(args.projectIds)
            ? args.projectIds.map((item) => ({
                projectId: typeof item === "string" ? Number(item) : item,
                role: "admin",
              }))
            : [];
        const parsed = groupGrantSchema.safeParse({
          globalAdmin: args.globalAdmin,
          projects,
        });
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        const group = await this.deps.directory.updateGroup(
          args.id,
          {
            name: current.name,
            memberIds: current.memberIds,
            globalAdmin: parsed.data.globalAdmin,
            projects: parsed.data.projects,
          },
          access,
        );
        return group ? ok(group) : fail(404, "Group not found");
      }
      case "get_database": {
        const connected = await this.connected();
        if (connected && !access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        return ok({ url: publicDatabaseUrl(this.deps.databaseUrl), connected });
      }
      case "get_logs": {
        const connected = await this.connected();
        if (connected && !access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = logQuerySchema.safeParse(args);
        const q = parsed.success ? parsed.data.q : "";
        const limit = parsed.success ? parsed.data.limit : 500;
        const levels = parsed.success ? parsed.data.levels : [];
        return ok({ lines: await this.deps.logs.read(q, limit, levels) });
      }
      case "save_search_filter": {
        const parsed = searchFilterWriteSchema.safeParse({
          scope: args.scope ?? "logs",
          name: args.name,
          payload: args.payload ?? args,
        });
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        if (parsed.data.scope === "logs" && !access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        if (parsed.data.scope === "qarantine" && !canViewProject(access, parsed.data.payload.projectId)) {
          return fail(403, "Project member only");
        }
        return ok(await this.deps.filters.create({ id: session.userId, name: session.user.displayName }, parsed.data));
      }
      case "list_testruns": {
        const current = await this.visibleProject(access, args, (id) => this.deps.testruns.projectExists(id));
        if ("status" in current) {
          return current;
        }
        const query = testrunListArgs(args);
        if (!query) {
          return fail(400, "Invalid request");
        }
        const listed = await this.deps.testruns.list(current.id, query);
        return ok({ testruns: listed.testruns, hasMore: listed.hasMore } satisfies { testruns: Testrun[]; hasMore: boolean });
      }
      case "list_blocked_tests": {
        const current = await this.visibleProject(access, args, (id) => this.deps.blockedTests.projectExists(id));
        if ("status" in current) {
          return current;
        }
        const parsed = blockedTestListQuerySchema.safeParse({
          q: readText(args.q),
          task: readText(args.task),
          skipTrials: args.skipTrials === true || args.skipTrials === "true",
        });
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok({
          tests: await this.deps.blockedTests.list(
            current.id,
            parsed.data.skipTrials === true || parsed.data.skipTrials === "true",
            parsed.data.q,
            parsed.data.task,
          ),
        });
      }
      case "list_blocked_test_history": {
        const current = await this.visibleProject(access, args, (id) => this.deps.blockedTests.projectExists(id));
        if ("status" in current) {
          return current;
        }
        const events = filterHistory(await this.deps.blockedTests.history(current.id), readText(args.q), readDays(args.days));
        return ok({ events });
      }
      case "list_related_blocked_test_events": {
        const current = await this.visibleProject(access, args, (id) => this.deps.blockedTests.projectExists(id));
        if ("status" in current) {
          return current;
        }
        const events = await this.deps.blockedTests.history(current.id);
        const testId = readText(args.testId);
        if (testId && !uuidPattern.test(testId)) {
          return fail(400, "Invalid request");
        }
        const eventId = readText(args.eventId);
        if (eventId && !uuidPattern.test(eventId)) {
          return fail(400, "Invalid request");
        }
        const blocked = testId ? await this.deps.blockedTests.get(current.id, testId) : null;
        const seed = relatedSeed(args, events, blocked);
        if (!seed) {
          return fail(eventId || testId ? 404 : 400, eventId || testId ? "Blocked test not found" : "Invalid request");
        }
        return ok({
          events: filterHistory(relatedBlockedTestEvents(events, seed), readText(args.q), readDays(args.days)),
        });
      }
      case "get_search_filter": {
        if (typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        const filter = await this.deps.filters.get(args.id);
        if (!filter) {
          return fail(404, "Filter not found");
        }
        if (filter.scope === "logs" && !access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        if (filter.scope === "qarantine" && !canViewProject(access, filter.payload.projectId)) {
          return fail(403, "Project member only");
        }
        return ok(filter);
      }
      default:
        return fail(404, "Unknown tool");
    }
  }

  private async visibleProject(
    access: OpenSession["user"]["access"],
    args: Record<string, unknown>,
    exists: (projectId: number) => Promise<boolean>,
  ): Promise<Project | ApiToolResult> {
    const current = await resolveProject(this.deps.directory, args);
    if (!current) {
      return missingProject(args);
    }
    if (!canViewProject(access, current.id)) {
      return fail(403, "Project member only");
    }
    if (!(await exists(current.id))) {
      return fail(404, "Project not found");
    }
    return current;
  }

  private async connected(): Promise<boolean> {
    try {
      await this.deps.pool.query("select 1");
      return true;
    } catch {
      return false;
    }
  }
}
