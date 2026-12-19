import {
  canAdminProject,
  canOpenProjectPage,
  canViewProject,
  createUserSchema,
  globalAdminSchema,
  groupGrantSchema,
  groupMemberSchema,
  groupWriteSchema,
  logQuerySchema,
  parseProjectId,
  projectWriteSchema,
  rulesSchema,
  searchFilterWriteSchema,
  type AgentSettings,
  type Project,
} from "@qamelot/contracts";
import type { Pool } from "pg";

import type { OpenSession } from "../auth/auth.service.js";
import { AuthService } from "../auth/auth.service.js";
import { hashPassword } from "../auth/password.js";
import { isDatabaseUnavailable } from "../db/unavailable.js";
import { DirectoryStore } from "../directory/directory.store.js";
import { visibleUsers } from "../directory/visible-users.js";
import { LogFile } from "../logs/log-file.js";
import { publicDatabaseUrl } from "../ops/database-url.js";
import { SearchFilterStore } from "../search/search-filter.store.js";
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
};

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
    },
    required: ["username", "password"],
  }),
  tool("set_global_admin", "PUT /api/v1/users/:id/admin. Grants or revokes global admin.", {
    type: "object",
    properties: {
      id: { type: "string" },
      globalAdmin: { type: "boolean" },
    },
    required: ["id", "globalAdmin"],
  }),
  tool("set_project_admin", "PUT /api/v1/users/:id/projects/:projectId. Grants or revokes project admin.", {
    type: "object",
    properties: {
      id: { type: "string" },
      projectId: { type: ["integer", "string"] },
      globalAdmin: { type: "boolean" },
    },
    required: ["id", "projectId", "globalAdmin"],
  }),
  tool("list_groups", "GET /api/v1/groups. Lists groups. Global admin only.", emptyObject),
  tool("create_group", "POST /api/v1/groups. Creates a group. Global admin only.", {
    type: "object",
    properties: { name: { type: "string" } },
    required: ["name"],
  }),
  tool("add_group_member", "POST /api/v1/groups/:id/members. Adds a user to a group. Global admin only.", {
    type: "object",
    properties: {
      id: { type: "string" },
      userId: { type: "string" },
    },
    required: ["id", "userId"],
  }),
  tool("set_group_grants", "PUT /api/v1/groups/:id/grants. Sets group grants. Global admin only.", {
    type: "object",
    properties: {
      id: { type: "string" },
      globalAdmin: { type: "boolean" },
      projectIds: { type: "array", items: { type: "integer" } },
    },
    required: ["id", "globalAdmin", "projectIds"],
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
    "POST /api/v1/search-filters. Saves a logs search filter for 24 hours and returns its UUID id and page path. Use this when the user asks to find logs. Put free text in q and error, warn, or info in levels. Do not invent an id. Do not return matching log lines.",
    {
      type: "object",
      properties: {
        scope: { type: "string", enum: ["logs"] },
        payload: {
          type: "object",
          properties: {
            q: { type: "string" },
            levels: { type: "array", items: { type: "string", enum: ["error", "warn", "info"] } },
            limit: { type: "integer" },
          },
        },
      },
      required: ["payload"],
    },
  ),
  tool("get_search_filter", "GET /api/v1/search-filters/:id. Returns a saved search filter.", {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  }),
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
  const id = readProjectId(args.id);
  if (id != null) {
    return projects.find((project) => project.id === id) ?? null;
  }
  const name =
    typeof args.name === "string" && args.name.trim()
      ? args.name.trim()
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
  const unnamed = readProjectId(args.id) == null && typeof args.name !== "string" && typeof args.id !== "string";
  return unnamed ? fail(400, "Invalid request") : fail(404, "Project not found");
}

function projectWrite(input: Record<string, unknown>, current?: Project) {
  return projectWriteSchema.safeParse({
    name: input.name ?? current?.name,
    description: input.description ?? current?.description ?? "",
    avatar: input.avatar ?? current?.avatar ?? "",
    rules: input.rules ?? current?.rules ?? "",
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
        return ok(
          await this.deps.directory.createLocalUser(parsed.data.username, await hashPassword(parsed.data.password)),
        );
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
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        return ok({ groups: await this.deps.directory.listGroups() });
      }
      case "create_group": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = groupWriteSchema.safeParse(args);
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok(await this.deps.directory.createGroup(parsed.data.name));
      }
      case "add_group_member": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = groupMemberSchema.safeParse(args);
        if (!parsed.success || typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        await this.deps.directory.addGroupMember(args.id, parsed.data.userId);
        return ok({ ok: true });
      }
      case "set_group_grants": {
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = groupGrantSchema.safeParse({
          ...args,
          projectIds: Array.isArray(args.projectIds)
            ? args.projectIds.map((item) => (typeof item === "string" ? Number(item) : item))
            : args.projectIds,
        });
        if (!parsed.success || typeof args.id !== "string" || !args.id) {
          return fail(400, "Invalid request");
        }
        if (parsed.data.globalAdmin && !access.superadmin) {
          const current = (await this.deps.directory.listGroups()).find((group) => group.id === args.id);
          if (!current?.globalAdmin) {
            return fail(403, "Superadmin only");
          }
        }
        await this.deps.directory.setGroupGrants(args.id, parsed.data.globalAdmin, parsed.data.projectIds);
        return ok({ ok: true });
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
        if (!access.globalAdmin) {
          return fail(403, "Global admin only");
        }
        const parsed = searchFilterWriteSchema.safeParse({
          scope: args.scope ?? "logs",
          payload: args.payload ?? args,
        });
        if (!parsed.success) {
          return fail(400, "Invalid request");
        }
        return ok(await this.deps.filters.create(session.userId, parsed.data));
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
        return ok(filter);
      }
      default:
        return fail(404, "Unknown tool");
    }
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
