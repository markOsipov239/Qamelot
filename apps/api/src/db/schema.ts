import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  username: text("username").notNull().unique(),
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
  projectId: integer("project_id"),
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
});

export const searchFilters = pgTable("search_filters", {
  id: uuid("id").primaryKey(),
  scope: text("scope").notNull(),
  payload: jsonb("payload").notNull(),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
