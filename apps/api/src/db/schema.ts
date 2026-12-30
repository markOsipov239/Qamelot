import { sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { TestcaseBaseOption, TestcaseCustomField, TestcaseFieldSection, TestcaseStep } from "@qamelot/contracts";

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull().default(""),
  avatar: text("avatar").notNull().default(""),
  email: text("email").notNull().default(""),
  agentRules: text("agent_rules").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const identities = pgTable("identities", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  provider: text("provider").notNull(),
  subject: text("subject").notNull(),
  passwordHash: text("password_hash"),
});

export const roleAssignments = pgTable("role_assignments", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  scope: text("scope").notNull(),
  roleKey: text("role_key").notNull(),
  groupId: uuid("group_id"),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
});

export const agentSettings = pgTable("agent_settings", {
  id: text("id").primaryKey(),
  chatModel: text("chat_model").notNull(),
  embeddingModel: text("embedding_model").notNull(),
  rules: text("rules").notNull().default(""),
});

export const projects = pgTable("projects", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  avatar: text("avatar").notNull().default(""),
  rules: text("rules").notNull().default(""),
  autoTestExportEnabled: boolean("auto_test_export_enabled").notNull().default(false),
  autoTestExportFields: jsonb("auto_test_export_fields").$type<string[]>().notNull()
    .default(["title", "steps", "automationStatus", "automatedTestName"]),
  testcaseKeyPrefix: text("testcase_key_prefix"),
  testcaseRootSectionName: text("testcase_root_section_name").notNull().default("All cases"),
  testcaseFieldSections: jsonb("testcase_field_sections").$type<TestcaseFieldSection[]>().notNull()
    .default([{ id: "general", name: "General", visible: true, hiddenFieldIds: [] },
      { id: "automation", name: "Automation", visible: true, hiddenFieldIds: [] },
      { id: "source", name: "Source", visible: true, hiddenFieldIds: [] },
      { id: "other", name: "Other", visible: true, hiddenFieldIds: [] }]),
  testcaseCustomFields: jsonb("testcase_custom_fields").$type<TestcaseCustomField[]>().notNull().default([]),
  testcaseTeamOptions: jsonb("testcase_team_options").$type<TestcaseBaseOption[]>().notNull().default([]),
  testcaseTagOptions: jsonb("testcase_tag_options").$type<TestcaseBaseOption[]>().notNull().default([]),
});

export const projectIdCounter = pgTable("project_id_counter", {
  lastIssued: integer("last_issued").notNull(),
});

export const projectMembers = pgTable(
  "project_members",
  {
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.userId] })],
);

export const groups = pgTable("groups", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (table) => [primaryKey({ columns: [table.groupId, table.userId] })],
);

export const groupGrants = pgTable("group_grants", {
  id: uuid("id").primaryKey(),
  groupId: uuid("group_id")
    .notNull()
    .references(() => groups.id),
  globalAdmin: boolean("global_admin").notNull().default(false),
  projectId: integer("project_id"),
  roleKey: text("role_key"),
});

export const searchFilters = pgTable("search_filters", {
  id: uuid("id").primaryKey(),
  scope: text("scope").notNull(),
  name: text("name").notNull().default(""),
  payload: jsonb("payload").notNull(),
  projectId: integer("project_id")
    .generatedAlwaysAs(sql`CASE WHEN scope = 'qarantine' THEN (payload->>'projectId')::integer END`)
    .references(() => projects.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  authorName: text("author_name").notNull().default(""),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const integrations = pgTable("integrations", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull().unique(),
  system: text("system").notNull(),
  category: text("category").notNull(),
  config: jsonb("config").notNull(),
  secrets: jsonb("secrets").notNull(),
  templates: jsonb("templates").notNull(),
});

export const projectIntegrations = pgTable(
  "project_integrations",
  {
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id),
    integrationId: uuid("integration_id")
      .notNull()
      .references(() => integrations.id),
    config: jsonb("config").notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.integrationId] })],
);

export const blockedTests = pgTable(
  "blocked_tests",
  {
    id: uuid("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    shortName: text("short_name").notNull(),
    testcaseId: text("testcase_id").notNull().default(""),
    tmsTask: text("tms_task").notNull().default(""),
    comment: text("comment").notNull().default(""),
    branchFilter: text("branch_filter").notNull().default(""),
    team: text("team").notNull().default(""),
    allowTrialRuns: boolean("allow_trial_runs").notNull().default(false),
    blockDate: timestamp("block_date", { withTimezone: true }).notNull().defaultNow(),
    commentAuthorId: text("comment_author_id").notNull().default(""),
    commentAuthorName: text("comment_author_name").notNull().default(""),
  },
  (table) => [uniqueIndex("blocked_tests_project_full_name").on(table.projectId, table.fullName)],
);

export const blockedTestEvents = pgTable("blocked_test_events", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  authorId: text("author_id").notNull().default(""),
  authorName: text("author_name").notNull().default(""),
  blockedTest: jsonb("blocked_test").notNull(),
});

export const testrunForms = pgTable("testrun_forms", {
  projectId: integer("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  defaultBranch: text("default_branch").notNull().default("dev"),
  params: jsonb("params").notNull(),
});

export const testrunFormPresets = pgTable("testrun_form_presets", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  visibility: text("visibility").notNull(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  defaultBranch: text("default_branch").notNull().default("dev"),
  params: jsonb("params").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testrunFormPresetFavorites = pgTable(
  "testrun_form_preset_favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    presetId: uuid("preset_id")
      .notNull()
      .references(() => testrunFormPresets.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.presetId] })],
);

export const runnerTokens = pgTable("runner_tokens", {
  projectId: integer("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testcaseSections = pgTable("testcase_sections", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  name: text("name").notNull(),
  caseKeyPrefix: text("case_key_prefix"),
});

export const testcaseKeyCounters = pgTable("testcase_key_counters", {
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  prefix: text("prefix").notNull(),
  lastIssued: integer("last_issued").notNull().default(0),
}, (table) => [primaryKey({ columns: [table.projectId, table.prefix] })]);

export const testcases = pgTable("testcases", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  caseKey: text("case_key").notNull(),
  sectionId: uuid("section_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  preconditions: text("preconditions").notNull().default(""),
  steps: jsonb("steps").$type<TestcaseStep[]>().notNull().default([]),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  customFields: jsonb("custom_fields").$type<Record<string, string | string[] | boolean>>().notNull().default({}),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  team: text("team").notNull().default(""),
  source: text("source").notNull().default("qamelot"),
  externalUrl: text("external_url").notNull().default(""),
  externalId: text("external_id").notNull().default(""),
  runnerTestId: text("runner_test_id").notNull().default(""),
  automationStatus: text("automation_status").notNull().default("manual"),
  status: text("status").notNull().default("draft"),
  automatedTestName: text("automated_test_name").notNull().default(""),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testcaseStepTemplates = pgTable("testcase_step_templates", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  step: jsonb("step").$type<TestcaseStep>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("testcase_step_templates_project_name").on(table.projectId, table.name)]);

export const testResults = pgTable("test_results", {
  id: uuid("id").primaryKey(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  testRunId: text("test_run_id")
    .notNull()
    .references(() => testruns.id, { onDelete: "cascade" }),
  testcaseId: text("testcase_id").notNull().default(""),
  caseId: uuid("case_id"),
  fullName: text("full_name").notNull(),
  shortName: text("short_name").notNull(),
  title: text("title").notNull().default(""),
  status: text("status").notNull(),
  attempts: integer("attempts").notNull().default(0),
  durationMs: integer("duration_ms"),
  expectedDurationMs: integer("expected_duration_ms").notNull().default(30000),
  message: text("message").notNull().default(""),
  runner: text("runner").notNull().default(""),
  thread: text("thread").notNull().default(""),
  tags: jsonb("tags").notNull(),
  reviewed: boolean("reviewed").notNull().default(false),
  resolution: text("resolution").notNull().default("Unreviewed"),
  testcaseExportedAt: timestamp("testcase_exported_at", { withTimezone: true }),
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const testResultRetries = pgTable("test_result_retries", {
  id: uuid("id").primaryKey(),
  resultId: uuid("result_id")
    .notNull()
    .references(() => testResults.id, { onDelete: "cascade" }),
  attempt: integer("attempt").notNull(),
  status: text("status").notNull(),
  durationMs: integer("duration_ms"),
  message: text("message").notNull().default(""),
  runner: text("runner").notNull().default(""),
  thread: text("thread").notNull().default(""),
  history: jsonb("history").notNull(),
  steps: jsonb("steps").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const testResultAttachments = pgTable("test_result_attachments", {
  id: uuid("id").primaryKey(),
  resultId: uuid("result_id")
    .notNull()
    .references(() => testResults.id, { onDelete: "cascade" }),
  attempt: integer("attempt").notNull(),
  kind: text("kind").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull().default(0),
  objectKey: text("object_key").notNull(),
});

export const testResultComments = pgTable("test_result_comments", {
  id: uuid("id").primaryKey(),
  resultId: uuid("result_id")
    .notNull()
    .references(() => testResults.id, { onDelete: "cascade" }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => users.id),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testruns = pgTable("testruns", {
  id: text("id").primaryKey(),
  tmsRunId: uuid("tms_run_id"),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  branch: text("branch").notNull().default(""),
  commit: text("commit").notNull().default(""),
  environment: text("environment").notNull().default(""),
  retries: integer("retries").notNull().default(1),
  parallelThreads: integer("parallel_threads").notNull().default(1),
  params: jsonb("params").notNull(),
  tags: jsonb("tags").notNull(),
  runners: jsonb("runners").notNull(),
  testsCount: integer("tests_count").notNull().default(0),
  successCount: integer("success_count").notNull().default(0),
  failsCount: integer("fails_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  durationMs: integer("duration_ms"),
  cicdJobId: text("cicd_job_id"),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
