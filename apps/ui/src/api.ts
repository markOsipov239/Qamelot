import {
  agentSettingsSchema,
  chatReplySchema,
  currentUserSchema,
  databaseQueryResultSchema,
  databaseStatusSchema,
  databaseTablesSchema,
  directorySchema,
  groupListSchema,
  logPageSchema,
  searchFilterSchema,
  projectListSchema,
  projectSchema,
  rulesSchema,
  type AgentSettings,
  type ChatMessage,
  type ChatReply,
  type ChatView,
  type CurrentUser,
  type DatabaseQueryResult,
  type DatabaseStatus,
  type DatabaseTable,
  type DirectoryUser,
  type GroupRecord,
  type LogLevel,
  type LogLine,
  type SearchFilter,
  type Project,
  type ProjectWrite,
} from "@qamelot/contracts";

async function readError(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string") {
    return (body as { message: string }).message;
  }
  return fallback;
}

export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  const response = await fetch("/api/v1/auth/me");
  if (response.status === 401) {
    return null;
  }
  if (response.status === 503) {
    throw new Error("Database unavailable");
  }
  if (!response.ok) {
    throw new Error("Не удалось получить сессию");
  }
  return currentUserSchema.parse(await response.json());
}

export async function login(username: string, password: string): Promise<void> {
  const response = await fetch("/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (response.status === 401) {
    throw new Error("Invalid username or password");
  }
  if (!response.ok) {
    throw new Error(await readError(response, "Could not sign in"));
  }
}

export async function logout(): Promise<void> {
  const response = await fetch("/api/v1/auth/logout", { method: "POST" });
  if (!response.ok) {
    throw new Error("Could not sign out");
  }
}

export async function fetchAgent(): Promise<AgentSettings> {
  const response = await fetch("/api/v1/agent");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load agent settings"));
  }
  return agentSettingsSchema.parse(await response.json());
}

export async function fetchRules(): Promise<string> {
  const response = await fetch("/api/v1/auth/rules");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load rules"));
  }
  return rulesSchema.parse(await response.json()).rules;
}

export async function saveRules(rules: string): Promise<string> {
  const response = await fetch("/api/v1/auth/rules", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ rules }),
  });
  if (!response.ok) {
    throw new Error("Could not save rules");
  }
  return rulesSchema.parse(await response.json()).rules;
}

export async function saveGlobalRules(rules: string): Promise<AgentSettings> {
  const response = await fetch("/api/v1/agent/rules", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ rules }),
  });
  if (!response.ok) {
    throw new Error("Could not save rules");
  }
  return agentSettingsSchema.parse(await response.json());
}

export async function sendChat(messages: ChatMessage[], view: ChatView, crown: boolean): Promise<ChatReply> {
  const response = await fetch("/api/v1/agent/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages, view, crown }),
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : "The model did not respond";
    throw new Error(message);
  }
  return chatReplySchema.parse(await response.json());
}

export async function fetchProjects(): Promise<Project[]> {
  const response = await fetch("/api/v1/projects");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load projects"));
  }
  return projectListSchema.parse(await response.json()).projects;
}

export async function saveProject(project: ProjectWrite & { id?: number }): Promise<Project> {
  const response = await fetch(project.id ? `/api/v1/projects/${project.id}` : "/api/v1/projects", {
    method: project.id ? "PUT" : "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: project.name,
      description: project.description,
      avatar: project.avatar,
      rules: project.rules,
    }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save project"));
  }
  return projectSchema.parse(await response.json());
}

export async function deleteProject(id: number): Promise<void> {
  const response = await fetch(`/api/v1/projects/${id}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete project"));
  }
}

export async function fetchUsers(): Promise<DirectoryUser[]> {
  const response = await fetch("/api/v1/users");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load users"));
  }
  return directorySchema.parse(await response.json()).users;
}

export async function createUser(username: string, password: string): Promise<void> {
  const response = await fetch("/api/v1/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not create user"));
  }
}

export async function setGlobalAdmin(id: string, globalAdmin: boolean): Promise<void> {
  const response = await fetch(`/api/v1/users/${id}/admin`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ globalAdmin }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not update admin"));
  }
}

export async function setProjectAdmin(userId: string, projectId: number, enabled: boolean): Promise<void> {
  const response = await fetch(`/api/v1/users/${userId}/projects/${projectId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ globalAdmin: enabled }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not update project admin"));
  }
}

export async function fetchGroups(): Promise<GroupRecord[]> {
  const response = await fetch("/api/v1/groups");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load groups"));
  }
  return groupListSchema.parse(await response.json()).groups;
}

export async function createGroup(name: string): Promise<void> {
  const response = await fetch("/api/v1/groups", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not create group"));
  }
}

export async function addGroupMember(groupId: string, userId: string): Promise<void> {
  const response = await fetch(`/api/v1/groups/${groupId}/members`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not add member"));
  }
}

export async function setGroupGrants(
  groupId: string,
  globalAdmin: boolean,
  projectIds: number[],
): Promise<void> {
  const response = await fetch(`/api/v1/groups/${groupId}/grants`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ globalAdmin, projectIds }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not update group"));
  }
}

export async function fetchDatabase(): Promise<DatabaseStatus> {
  const response = await fetch("/api/v1/database");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load database status"));
  }
  return databaseStatusSchema.parse(await response.json());
}

export async function fetchDatabaseTables(): Promise<DatabaseTable[]> {
  const response = await fetch("/api/v1/database/tables");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load tables"));
  }
  return databaseTablesSchema.parse(await response.json()).tables;
}

export async function runDatabaseQuery(sql: string): Promise<DatabaseQueryResult> {
  const response = await fetch("/api/v1/database/query", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not run query"));
  }
  return databaseQueryResultSchema.parse(await response.json());
}

export async function fetchLogs(query: string, limit: number, levels: LogLevel[] = []): Promise<LogLine[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  if (levels.length > 0) {
    params.set("levels", levels.join(","));
  }
  const response = await fetch(`/api/v1/logs?${params.toString()}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load logs"));
  }
  return logPageSchema.parse(await response.json()).lines;
}

export async function fetchSearchFilter(id: string): Promise<SearchFilter> {
  const response = await fetch(`/api/v1/search-filters/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load filter"));
  }
  return searchFilterSchema.parse(await response.json());
}
