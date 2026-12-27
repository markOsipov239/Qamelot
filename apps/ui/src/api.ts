import {
  agentSettingsSchema,
  currentUserSchema,
  databaseQueryResultSchema,
  databaseStatusSchema,
  databaseTablesSchema,
  directorySchema,
  directoryUserSchema,
  groupListSchema,
  groupSchema,
  userProfileSchema,
  userRolesSchema,
  logPageSchema,
  searchFilterSchema,
  projectListSchema,
  projectSchema,
  rulesSchema,
  type AgentSettings,
  type CurrentUser,
  type DatabaseQueryResult,
  type DatabaseStatus,
  type DatabaseTable,
  type DirectoryUser,
  type GroupRecord,
  type GroupUpdate,
  type UserProfile,
  type UserRoles,
  type UserRolesWrite,
  type UserWrite,
  type LogLevel,
  type LogLine,
  type SearchFilter,
  type Project,
  type ProjectWrite,
  integrationCheckSchema,
  integrationListSchema,
  integrationSchema,
  projectIntegrationListSchema,
  projectIntegrationSchema,
  type IntegrationCheck,
  type IntegrationCheckWrite,
  type IntegrationRecord,
  type IntegrationWrite,
  type ProjectIntegrationRecord,
  blockedTaskBulkResultSchema,
  blockedTaskSummarySchema,
  blockedTestHistorySchema,
  blockedTestListSchema,
  blockedTestSchema,
  taskStatusListSchema,
  type BlockedTaskBulkResult,
  type BlockedTaskSummary,
  type BlockedTest,
  type BlockedTestHistoryItem,
  type BlockedTestWrite,
  type TaskStatus,
  testrunBranchesSchema,
  testrunFormPresetListSchema,
  testrunFormPresetSchema,
  testrunFormSchema,
  testrunListSchema,
  testrunListSearch,
  testrunSchema,
  testrunStartResultSchema,
  type Testrun,
  type TestrunForm,
  type TestrunFormPreset,
  type TestrunFormPresetWrite,
  type TestrunFormWrite,
  type TestrunList,
  type TestrunListQuery,
  type TestrunStartResult,
  type TestrunStartWrite,
  testcaseListSchema,
  testcaseSchema,
  testHistorySchema,
  testResultDetailSchema,
  testResultTestcaseExportSchema,
  testResultFacetsSchema,
  testResultListSchema,
  testResultSchema,
  testStatsSchema,
  testrunTimelineSchema,
  type QaResolution,
  type Testcase,
  type TestcaseWrite,
  type TestHistory,
  type TestHistoryQuery,
  type TestResult,
  type TestResultDetail,
  type ProjectAutoTestExportField,
  type TestResultFacets,
  type TestResultList,
  type TestResultListQuery,
  type TestStats,
  type TestStatsSortField,
  type TestrunTimeline,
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
      autoTestExportEnabled: project.autoTestExportEnabled,
      autoTestExportFields: project.autoTestExportFields,
      testcaseFieldSections: project.testcaseFieldSections,
      testcaseCustomFields: project.testcaseCustomFields,
      testcaseTeamOptions: project.testcaseTeamOptions,
      testcaseTagOptions: project.testcaseTagOptions,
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

export async function createUser(input: {
  username: string;
  password: string;
  displayName?: string;
  avatar?: string;
}): Promise<DirectoryUser> {
  const response = await fetch("/api/v1/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not create user"));
  }
  return directoryUserSchema.parse(await response.json());
}

export async function fetchUser(id: string): Promise<UserProfile> {
  const response = await fetch(`/api/v1/users/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load user"));
  }
  return userProfileSchema.parse(await response.json());
}

export async function saveUser(id: string, input: UserWrite): Promise<UserProfile> {
  const response = await fetch(`/api/v1/users/${id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save user"));
  }
  return userProfileSchema.parse(await response.json());
}

export async function deleteUser(id: string): Promise<void> {
  const response = await fetch(`/api/v1/users/${id}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete user"));
  }
}

export async function fetchUserRoles(id: string): Promise<UserRoles> {
  const response = await fetch(`/api/v1/users/${id}/roles`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load roles"));
  }
  return userRolesSchema.parse(await response.json());
}

export async function saveUserRoles(id: string, input: UserRolesWrite): Promise<UserRoles> {
  const response = await fetch(`/api/v1/users/${id}/roles`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save roles"));
  }
  return userRolesSchema.parse(await response.json());
}

export async function saveMe(input: UserWrite): Promise<CurrentUser> {
  const response = await fetch("/api/v1/auth/me", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save profile"));
  }
  return currentUserSchema.parse(await response.json());
}

export async function fetchMyRoles(): Promise<UserRoles> {
  const response = await fetch("/api/v1/auth/me/roles");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load roles"));
  }
  return userRolesSchema.parse(await response.json());
}

export async function fetchGroups(): Promise<GroupRecord[]> {
  const response = await fetch("/api/v1/groups");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load groups"));
  }
  return groupListSchema.parse(await response.json()).groups;
}

export async function fetchGroup(id: string): Promise<GroupRecord> {
  const response = await fetch(`/api/v1/groups/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load group"));
  }
  return groupSchema.parse(await response.json());
}

export async function createGroup(name: string): Promise<GroupRecord> {
  const response = await fetch("/api/v1/groups", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not create group"));
  }
  return groupSchema.parse(await response.json());
}

export async function saveGroup(id: string, input: GroupUpdate): Promise<GroupRecord> {
  const response = await fetch(`/api/v1/groups/${id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save group"));
  }
  return groupSchema.parse(await response.json());
}

export async function deleteGroup(id: string): Promise<void> {
  const response = await fetch(`/api/v1/groups/${id}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete group"));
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

export async function fetchIntegrations(): Promise<IntegrationRecord[]> {
  const response = await fetch("/api/v1/integrations");
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load integrations"));
  }
  return integrationListSchema.parse(await response.json()).integrations;
}

export async function fetchIntegration(id: string): Promise<IntegrationRecord> {
  const response = await fetch(`/api/v1/integrations/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load integration"));
  }
  return integrationSchema.parse(await response.json());
}

export async function saveIntegration(input: IntegrationWrite & { id?: string }): Promise<IntegrationRecord> {
  const response = await fetch(input.id ? `/api/v1/integrations/${input.id}` : "/api/v1/integrations", {
    method: input.id ? "PUT" : "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      system: input.system,
      config: input.config,
      secrets: input.secrets,
      templates: input.templates,
    }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save integration"));
  }
  return integrationSchema.parse(await response.json());
}

export async function deleteIntegration(id: string): Promise<void> {
  const response = await fetch(`/api/v1/integrations/${id}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete integration"));
  }
}

export async function checkIntegration(input: IntegrationCheckWrite & { id?: string }): Promise<IntegrationCheck> {
  const response = await fetch(input.id ? `/api/v1/integrations/${input.id}/check` : "/api/v1/integrations/check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      system: input.system,
      config: input.config,
      secrets: input.secrets,
      project: input.project,
    }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not check connection"));
  }
  return integrationCheckSchema.parse(await response.json());
}

export async function fetchProjectIntegrations(projectId: number): Promise<ProjectIntegrationRecord[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/integrations`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load project integrations"));
  }
  return projectIntegrationListSchema.parse(await response.json()).integrations;
}

export async function saveProjectIntegration(
  projectId: number,
  integrationId: string,
  config: Record<string, string>,
): Promise<ProjectIntegrationRecord> {
  const response = await fetch(`/api/v1/projects/${projectId}/integrations/${integrationId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ config }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save project integration"));
  }
  return projectIntegrationSchema.parse(await response.json());
}

export async function deleteProjectIntegration(projectId: number, integrationId: string): Promise<void> {
  const response = await fetch(`/api/v1/projects/${projectId}/integrations/${integrationId}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not remove project integration"));
  }
}

export async function checkProjectIntegration(
  projectId: number,
  integrationId: string,
  config: Record<string, string>,
): Promise<IntegrationCheck> {
  const response = await fetch(`/api/v1/projects/${projectId}/integrations/${integrationId}/check`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ config }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not check connection"));
  }
  return integrationCheckSchema.parse(await response.json());
}

export async function fetchSearchFilter(id: string): Promise<SearchFilter> {
  const response = await fetch(`/api/v1/search-filters/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load filter"));
  }
  return searchFilterSchema.parse(await response.json());
}

export async function fetchBlockedTests(
  projectId: number,
  query: { q?: string; task?: string } = {},
): Promise<BlockedTest[]> {
  const params = new URLSearchParams();
  if (query.q?.trim()) {
    params.set("q", query.q.trim());
  }
  if (query.task?.trim()) {
    params.set("task", query.task.trim());
  }
  const suffix = params.toString() ? `?${params}` : "";
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests${suffix}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load blocked tests"));
  }
  return blockedTestListSchema.parse(await response.json()).tests;
}

export async function fetchBlockedTaskSummary(projectId: number, task: string): Promise<BlockedTaskSummary> {
  const response = await fetch(
    `/api/v1/projects/${projectId}/blocked-tests/task-summary?task=${encodeURIComponent(task)}`,
  );
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the task summary"));
  }
  return blockedTaskSummarySchema.parse(await response.json());
}

export async function setBlockedTaskTrial(
  projectId: number,
  task: string,
  allowTrialRuns: boolean,
): Promise<BlockedTaskSummary> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests/task-trial`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ task, allowTrialRuns }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not update trial runs"));
  }
  return blockedTaskSummarySchema.parse(await response.json());
}

export async function unblockBlockedTask(projectId: number, task: string): Promise<BlockedTaskBulkResult> {
  const response = await fetch(
    `/api/v1/projects/${projectId}/blocked-tests/by-task?task=${encodeURIComponent(task)}`,
    { method: "DELETE" },
  );
  if (!response.ok) {
    throw new Error(await readError(response, "Could not unblock the tests"));
  }
  return blockedTaskBulkResultSchema.parse(await response.json());
}

export async function fetchBlockedTestHistory(projectId: number): Promise<BlockedTestHistoryItem[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests/history`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load block history"));
  }
  return blockedTestHistorySchema.parse(await response.json()).events;
}

export async function fetchTaskStatuses(projectId: number, tasks: string[]): Promise<TaskStatus[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests/task-statuses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tasks }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load task statuses"));
  }
  return taskStatusListSchema.parse(await response.json()).statuses;
}

export async function blockTest(projectId: number, input: BlockedTestWrite): Promise<BlockedTest> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not block the test"));
  }
  return blockedTestSchema.parse(await response.json());
}

export async function editBlockedTest(projectId: number, testId: string, input: BlockedTestWrite): Promise<BlockedTest> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests/${testId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save the blocked test"));
  }
  return blockedTestSchema.parse(await response.json());
}

export async function unblockTest(projectId: number, testId: string): Promise<BlockedTest> {
  const response = await fetch(`/api/v1/projects/${projectId}/blocked-tests/${testId}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not unblock the test"));
  }
  return blockedTestSchema.parse(await response.json());
}

export async function fetchTestrunForm(projectId: number): Promise<TestrunForm> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the testrun form"));
  }
  return testrunFormSchema.parse(await response.json());
}

export async function saveTestrunForm(projectId: number, input: TestrunFormWrite): Promise<TestrunForm> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save the testrun form"));
  }
  return testrunFormSchema.parse(await response.json());
}

export async function fetchTestrunFormPresets(projectId: number): Promise<TestrunFormPreset[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/presets`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load form presets"));
  }
  return testrunFormPresetListSchema.parse(await response.json()).presets;
}

export async function createTestrunFormPreset(
  projectId: number,
  input: TestrunFormPresetWrite,
): Promise<TestrunFormPreset> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/presets`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save the preset"));
  }
  return testrunFormPresetSchema.parse(await response.json());
}

export async function updateTestrunFormPreset(
  projectId: number,
  presetId: string,
  input: TestrunFormPresetWrite,
): Promise<TestrunFormPreset> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/presets/${presetId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save the preset"));
  }
  return testrunFormPresetSchema.parse(await response.json());
}

export async function deleteTestrunFormPreset(projectId: number, presetId: string): Promise<void> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/presets/${presetId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete the preset"));
  }
}

export async function setTestrunFormPresetFavorite(
  projectId: number,
  presetId: string,
  favorite: boolean,
): Promise<TestrunFormPreset> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/presets/${presetId}/favorite`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ favorite }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not update the favorite"));
  }
  return testrunFormPresetSchema.parse(await response.json());
}

export async function fetchTestrunBranches(projectId: number): Promise<string[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/testrun-form/branches`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load branches"));
  }
  return testrunBranchesSchema.parse(await response.json()).branches;
}

export async function startTestrun(projectId: number, input: TestrunStartWrite): Promise<TestrunStartResult> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not start the testrun"));
  }
  return testrunStartResultSchema.parse(await response.json());
}

export async function fetchTestruns(projectId: number, query: TestrunListQuery): Promise<TestrunList> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns?${testrunListSearch(query)}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load testruns"));
  }
  return testrunListSchema.parse(await response.json());
}

export async function cancelTestrun(projectId: number, testRunId: string): Promise<Testrun> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/cancel`, { method: "POST" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not cancel the testrun"));
  }
  return testrunSchema.parse(await response.json());
}

export async function deleteTestrun(projectId: number, testRunId: string): Promise<void> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not delete the testrun"));
  }
}

export async function fetchTestrun(projectId: number, testRunId: string): Promise<Testrun> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the testrun"));
  }
  return testrunSchema.parse(await response.json());
}

export async function fetchTestrunResults(
  projectId: number,
  testRunId: string,
  query: TestResultListQuery,
): Promise<TestResultList> {
  const params = new URLSearchParams();
  if (query.statuses.length > 0) params.set("statuses", query.statuses.join(","));
  if (query.runner) params.set("runner", query.runner);
  if (query.thread) params.set("thread", query.thread);
  if (query.tag) params.set("tag", query.tag);
  if (query.search) params.set("search", query.search);
  if (query.reviewed) params.set("reviewed", query.reviewed);
  if (query.resolutions.length > 0) params.set("resolutions", query.resolutions.join(","));
  if (query.retried) params.set("retried", query.retried);
  if (query.blocked) params.set("blocked", query.blocked);
  params.set("skip", String(query.skip));
  params.set("limit", String(query.limit));
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/results?${params}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load test results"));
  }
  return testResultListSchema.parse(await response.json());
}

export async function fetchTestrunResultFacets(projectId: number, testRunId: string): Promise<TestResultFacets> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/result-facets`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load result filters"));
  }
  return testResultFacetsSchema.parse(await response.json());
}

export async function fetchTestrunResult(
  projectId: number,
  testRunId: string,
  resultId: string,
): Promise<TestResultDetail> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/results/${resultId}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the test result"));
  }
  return testResultDetailSchema.parse(await response.json());
}

export async function saveTestResultReview(
  projectId: number,
  testRunId: string,
  resultId: string,
  resolution: QaResolution,
): Promise<TestResult> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/results/${resultId}/review`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ resolution }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not save the review"));
  }
  return testResultSchema.parse(await response.json());
}

export async function addTestResultComment(
  projectId: number,
  testRunId: string,
  resultId: string,
  body: string,
): Promise<TestResultDetail> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/results/${resultId}/comments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not add the comment"));
  }
  return testResultDetailSchema.parse(await response.json());
}

export async function exportTestResultToTestcase(
  projectId: number,
  testRunId: string,
  resultId: string,
  attempt: number,
  fields: ProjectAutoTestExportField[],
): Promise<string> {
  const parsed = testResultTestcaseExportSchema.parse({ attempt, fields });
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/results/${resultId}/testcase-export`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(parsed),
  });
  if (!response.ok) throw new Error(await readError(response, "Could not export the test result to the testcase"));
  const result = await response.json() as { exportedAt: string };
  return result.exportedAt;
}

export async function fetchAttachmentText(projectId: number, attachmentId: string): Promise<string> {
  const response = await fetch(`/api/v1/projects/${projectId}/attachments/${attachmentId}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the attachment"));
  }
  return response.text();
}

export async function fetchTestrunTimeline(projectId: number, testRunId: string): Promise<TestrunTimeline> {
  const response = await fetch(`/api/v1/projects/${projectId}/testruns/${testRunId}/timeline`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the timeline"));
  }
  return testrunTimelineSchema.parse(await response.json());
}

export async function fetchTestStats(projectId: number, search = "", options: {
  skip?: number; sort?: TestStatsSortField; direction?: "asc" | "desc"; from?: string; to?: string;
} = {}): Promise<TestStats> {
  const params = new URLSearchParams({ skip: String(options.skip ?? 0), limit: "200" });
  if (options.sort) params.set("sort", options.sort);
  if (options.direction) params.set("direction", options.direction);
  if (options.from) params.set("from", options.from);
  if (options.to) params.set("to", options.to);
  if (search) params.set("search", search);
  const response = await fetch(`/api/v1/projects/${projectId}/stats?${params}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load stats"));
  }
  return testStatsSchema.parse(await response.json());
}

export async function fetchTestHistory(projectId: number, testId: string, query: Partial<TestHistoryQuery> = {}): Promise<TestHistory> {
  const params = new URLSearchParams({ testId });
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
  const response = await fetch(`/api/v1/projects/${projectId}/stats/history?${params}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load test history"));
  }
  return testHistorySchema.parse(await response.json());
}

export async function fetchTestcases(projectId: number): Promise<Testcase[]> {
  const response = await fetch(`/api/v1/projects/${projectId}/testcases`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load testcases"));
  }
  return testcaseListSchema.parse(await response.json()).cases;
}

export async function fetchTestcase(projectId: number, caseId: string): Promise<Testcase> {
  const response = await fetch(`/api/v1/projects/${projectId}/testcases/${encodeURIComponent(caseId)}`);
  if (!response.ok) {
    throw new Error(await readError(response, "Could not load the testcase"));
  }
  return testcaseSchema.parse(await response.json());
}

export async function createTestcase(projectId: number, input: TestcaseWrite): Promise<Testcase> {
  const response = await fetch(`/api/v1/projects/${projectId}/testcases`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Could not create the testcase"));
  }
  return testcaseSchema.parse(await response.json());
}
