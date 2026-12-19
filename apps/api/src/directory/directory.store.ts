import { randomUUID } from "node:crypto";

import {
  accessFrom,
  adminRoleKey,
  projectAdminRoleKey,
  superadminRoleKey,
  type DirectoryUser,
  type GroupRecord,
  type Project,
  type ProjectWrite,
} from "@qamelot/contracts";
import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import {
  groupGrants,
  groupMembers,
  groups,
  identities,
  projectIdCounter,
  projectMembers,
  projects,
  roleAssignments,
  users,
} from "../db/schema.js";

export class DirectoryStore {
  constructor(private readonly db: AppDatabase) {}

  async listProjects(): Promise<Project[]> {
    const rows = await this.db.select().from(projects).orderBy(asc(projects.id));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      avatar: row.avatar,
      rules: row.rules,
    }));
  }

  async createProject(input: ProjectWrite): Promise<Project> {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(projectIdCounter)
        .set({ lastIssued: sql`${projectIdCounter.lastIssued} + 1` })
        .returning();
      const id = updated[0]?.lastIssued;
      if (!id) {
        throw new Error("Project id counter is missing");
      }
      await tx.insert(projects).values({ id, ...input });
      return { id, ...input };
    });
  }

  async updateProject(id: number, input: ProjectWrite): Promise<Project | null> {
    const updated = await this.db.update(projects).set(input).where(eq(projects.id, id)).returning();
    const row = updated[0];
    return row
      ? { id: row.id, name: row.name, description: row.description, avatar: row.avatar, rules: row.rules }
      : null;
  }

  async deleteProject(id: number): Promise<boolean> {
    await this.db.delete(roleAssignments).where(eq(roleAssignments.projectId, id));
    const deleted = await this.db.delete(projects).where(eq(projects.id, id)).returning({ id: projects.id });
    return deleted.length > 0;
  }

  async projectRules(id: number): Promise<string> {
    const rows = await this.db.select({ rules: projects.rules }).from(projects).where(eq(projects.id, id)).limit(1);
    return rows[0]?.rules ?? "";
  }

  async listUsers(): Promise<DirectoryUser[]> {
    const people = await this.db.select({ id: users.id, username: users.username }).from(users);
    const roles = await this.db.select().from(roleAssignments);
    const members = await this.db.select().from(projectMembers);
    const memberships = await this.db.select().from(groupMembers);
    const grants = await this.db.select().from(groupGrants);
    return people.map((person) => {
      const assignments = roles
        .filter((role) => role.userId === person.id)
        .map((role) => ({
          scope: role.scope as "global" | "group" | "project",
          roleKey: role.roleKey,
          groupId: role.groupId,
          projectId: role.projectId,
        }));
      const groupIds = memberships.filter((item) => item.userId === person.id).map((item) => item.groupId);
      for (const grant of grants.filter((item) => groupIds.includes(item.groupId))) {
        if (grant.globalAdmin) {
          assignments.push({ scope: "global", roleKey: adminRoleKey, groupId: null, projectId: null });
        }
        if (grant.projectId) {
          assignments.push({
            scope: "project",
            roleKey: projectAdminRoleKey,
            groupId: null,
            projectId: grant.projectId,
          });
        }
      }
      const access = accessFrom(assignments);
      const projectIds = [
        ...new Set([
          ...access.projectIds,
          ...members.filter((item) => item.userId === person.id).map((item) => item.projectId),
        ]),
      ];
      return {
        id: person.id,
        username: person.username,
        globalAdmin: access.globalAdmin,
        superadmin: access.superadmin,
        projectIds,
        adminProjectIds: access.projectIds,
      };
    });
  }

  async createLocalUser(username: string, passwordHash: string): Promise<DirectoryUser> {
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({ id, username });
      await tx.insert(identities).values({
        id: randomUUID(),
        userId: id,
        provider: "local",
        subject: username,
        passwordHash,
      });
    });
    return { id, username, globalAdmin: false, superadmin: false, projectIds: [], adminProjectIds: [] };
  }

  async setGlobalAdmin(userId: string, enabled: boolean): Promise<void> {
    const existing = await this.db
      .select()
      .from(roleAssignments)
      .where(and(eq(roleAssignments.userId, userId), eq(roleAssignments.scope, "global")));
    if (existing.some((role) => role.roleKey === superadminRoleKey)) {
      return;
    }
    await this.db
      .delete(roleAssignments)
      .where(
        and(
          eq(roleAssignments.userId, userId),
          eq(roleAssignments.scope, "global"),
          eq(roleAssignments.roleKey, adminRoleKey),
        ),
      );
    if (enabled) {
      await this.db.insert(roleAssignments).values({
        id: randomUUID(),
        userId,
        scope: "global",
        roleKey: adminRoleKey,
        groupId: null,
        projectId: null,
      });
    }
  }

  async setProjectAdmin(userId: string, projectId: number, enabled: boolean): Promise<void> {
    await this.db
      .delete(roleAssignments)
      .where(
        and(
          eq(roleAssignments.userId, userId),
          eq(roleAssignments.scope, "project"),
          eq(roleAssignments.projectId, projectId),
          eq(roleAssignments.roleKey, projectAdminRoleKey),
        ),
      );
    if (enabled) {
      await this.db.insert(roleAssignments).values({
        id: randomUUID(),
        userId,
        scope: "project",
        roleKey: projectAdminRoleKey,
        groupId: null,
        projectId,
      });
      await this.db.insert(projectMembers).values({ projectId, userId }).onConflictDoNothing();
    }
  }

  async listGroups(): Promise<GroupRecord[]> {
    const rows = await this.db.select().from(groups);
    const members = await this.db.select().from(groupMembers);
    const grants = await this.db.select().from(groupGrants);
    return rows.map((group) => ({
      id: group.id,
      name: group.name,
      memberIds: members.filter((item) => item.groupId === group.id).map((item) => item.userId),
      globalAdmin: grants.some((grant) => grant.groupId === group.id && grant.globalAdmin),
      projectIds: grants
        .filter((grant) => grant.groupId === group.id && grant.projectId)
        .map((grant) => grant.projectId as number),
    }));
  }

  async createGroup(name: string): Promise<GroupRecord> {
    const id = randomUUID();
    await this.db.insert(groups).values({ id, name });
    return { id, name, memberIds: [], globalAdmin: false, projectIds: [] };
  }

  async addGroupMember(groupId: string, userId: string): Promise<void> {
    await this.db.insert(groupMembers).values({ groupId, userId }).onConflictDoNothing();
  }

  async setGroupGrants(groupId: string, globalAdmin: boolean, projectIds: number[]): Promise<void> {
    await this.db.delete(groupGrants).where(eq(groupGrants.groupId, groupId));
    if (globalAdmin) {
      await this.db.insert(groupGrants).values({
        id: randomUUID(),
        groupId,
        globalAdmin: true,
        projectId: null,
      });
    }
    if (projectIds.length > 0) {
      await this.db.insert(groupGrants).values(
        projectIds.map((projectId) => ({
          id: randomUUID(),
          groupId,
          globalAdmin: false,
          projectId,
        })),
      );
    }
  }

  async usersInProjects(projectIds: number[]): Promise<string[]> {
    if (projectIds.length === 0) {
      return [];
    }
    const rows = await this.db
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .where(inArray(projectMembers.projectId, projectIds));
    return rows.map((row) => row.userId);
  }
}
