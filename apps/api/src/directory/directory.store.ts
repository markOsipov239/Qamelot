import { randomUUID } from "node:crypto";

import {
  accessFrom,
  adminRoleKey,
  applyGroupGrantChanges,
  applyUserRoleChanges,
  normalizeProjectRole,
  projectAdminRoleKey,
  roleScopeLabel,
  superadminRoleKey,
  type Access,
  type DirectoryUser,
  type GroupProjectGrant,
  type GroupRecord,
  type GroupUpdate,
  type Project,
  type ProjectRole,
  type ProjectWrite,
  type UserProfile,
  type UserRoles,
  type UserRolesWrite,
  type UserWrite,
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
  searchFilters,
  sessions,
  users,
} from "../db/schema.js";

export class UsernameTakenError extends Error {
  constructor() {
    super("Username is already taken");
  }
}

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
    const people = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatar: users.avatar,
      })
      .from(users);
    const roles = await this.loadAssignments();
    return people.map((person) => this.toDirectoryUser(person, roles.get(person.id) ?? emptyRoles()));
  }

  async getUser(id: string): Promise<UserProfile | null> {
    const rows = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatar: users.avatar,
        email: users.email,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    const row = rows[0];
    return row
      ? {
          id: row.id,
          username: row.username,
          displayName: row.displayName || row.username,
          avatar: row.avatar,
          email: row.email,
        }
      : null;
  }

  async getUserRoles(id: string): Promise<UserRoles | null> {
    const profile = await this.getUser(id);
    if (!profile) {
      return null;
    }
    const roles = await this.loadAssignments();
    return roles.get(id) ?? emptyRoles();
  }

  async createLocalUser(
    username: string,
    passwordHash: string,
    displayName = username,
    avatar = "",
    email = "",
  ): Promise<DirectoryUser> {
    await this.assertUsernameFree(username);
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({
        id,
        username,
        displayName: displayName.trim() || username,
        avatar,
        email,
      });
      await tx.insert(identities).values({
        id: randomUUID(),
        userId: id,
        provider: "local",
        subject: username,
        passwordHash,
      });
    });
    return this.toDirectoryUser(
      { id, username, displayName: displayName.trim() || username, avatar },
      emptyRoles(),
    );
  }

  async updateUser(id: string, input: UserWrite, passwordHash?: string): Promise<UserProfile | null> {
    const current = await this.getUser(id);
    if (!current) {
      return null;
    }
    if (input.username !== current.username) {
      await this.assertUsernameFree(input.username, id);
    }
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          username: input.username,
          displayName: input.displayName,
          avatar: input.avatar,
          ...(input.email !== undefined ? { email: input.email } : {}),
        })
        .where(eq(users.id, id));
      await tx
        .update(identities)
        .set({
          subject: input.username,
          ...(passwordHash ? { passwordHash } : {}),
        })
        .where(and(eq(identities.userId, id), eq(identities.provider, "local")));
    });
    return this.getUser(id);
  }

  async deleteUser(id: string): Promise<boolean> {
    const current = await this.getUserRoles(id);
    if (!current) {
      return false;
    }
    if (current.superadmin) {
      return false;
    }
    await this.db.transaction(async (tx) => {
      await tx.delete(searchFilters).where(eq(searchFilters.createdBy, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.delete(identities).where(eq(identities.userId, id));
      await tx.delete(roleAssignments).where(eq(roleAssignments.userId, id));
      await tx.delete(groupMembers).where(eq(groupMembers.userId, id));
      await tx.delete(projectMembers).where(eq(projectMembers.userId, id));
      await tx.delete(users).where(eq(users.id, id));
    });
    return true;
  }

  async setUserRoles(id: string, requested: UserRolesWrite, actor: Access): Promise<UserRoles | null> {
    const current = await this.getUserRoles(id);
    if (!current) {
      return null;
    }
    const next = applyUserRoleChanges(current, requested, actor);
    await this.db.transaction(async (tx) => {
      if (!current.superadmin) {
        await tx
          .delete(roleAssignments)
          .where(
            and(
              eq(roleAssignments.userId, id),
              eq(roleAssignments.scope, "global"),
              eq(roleAssignments.roleKey, adminRoleKey),
            ),
          );
        if (next.globalAdmin) {
          await tx.insert(roleAssignments).values({
            id: randomUUID(),
            userId: id,
            scope: "global",
            roleKey: adminRoleKey,
            groupId: null,
            projectId: null,
          });
        }
      }
      const managed = new Set(
        [...current.projects, ...requested.projects]
          .filter((item) => actor.globalAdmin || actor.projectIds.includes(item.projectId))
          .map((item) => item.projectId),
      );
      for (const projectId of managed) {
        await tx
          .delete(roleAssignments)
          .where(
            and(
              eq(roleAssignments.userId, id),
              eq(roleAssignments.scope, "project"),
              eq(roleAssignments.projectId, projectId),
            ),
          );
      }
      const written = next.projects.filter((item) => managed.has(item.projectId));
      if (written.length > 0) {
        await tx.insert(roleAssignments).values(
          written.map((item) => ({
            id: randomUUID(),
            userId: id,
            scope: "project" as const,
            roleKey: item.role,
            groupId: null,
            projectId: item.projectId,
          })),
        );
      }
      for (const item of written) {
        await tx.insert(projectMembers).values({ projectId: item.projectId, userId: id }).onConflictDoNothing();
      }
    });
    return this.getUserRoles(id);
  }

  async setGlobalAdmin(userId: string, enabled: boolean): Promise<void> {
    const current = await this.getUserRoles(userId);
    if (!current || current.superadmin) {
      return;
    }
    await this.setUserRoles(
      userId,
      { globalAdmin: enabled, projects: current.projects },
      {
        superadmin: true,
        globalAdmin: true,
        projectIds: [],
        workerProjectIds: [],
        memberProjectIds: [],
      },
    );
  }

  async setProjectAdmin(userId: string, projectId: number, enabled: boolean): Promise<void> {
    const current = await this.getUserRoles(userId);
    if (!current) {
      return;
    }
    const projects = current.projects.filter((item) => item.projectId !== projectId);
    if (enabled) {
      projects.push({ projectId, role: projectAdminRoleKey });
    }
    await this.setUserRoles(
      userId,
      { globalAdmin: current.globalAdmin, projects },
      {
        superadmin: true,
        globalAdmin: true,
        projectIds: [],
        workerProjectIds: [],
        memberProjectIds: [],
      },
    );
  }

  async listGroups(): Promise<GroupRecord[]> {
    const rows = await this.db.select().from(groups);
    const members = await this.db.select().from(groupMembers);
    const grants = await this.db.select().from(groupGrants);
    return rows.map((group) => this.toGroup(group, members, grants));
  }

  async getGroup(id: string): Promise<GroupRecord | null> {
    const rows = await this.db.select().from(groups).where(eq(groups.id, id)).limit(1);
    const group = rows[0];
    if (!group) {
      return null;
    }
    const members = await this.db.select().from(groupMembers).where(eq(groupMembers.groupId, id));
    const grants = await this.db.select().from(groupGrants).where(eq(groupGrants.groupId, id));
    return this.toGroup(group, members, grants);
  }

  async createGroup(name: string): Promise<GroupRecord> {
    const id = randomUUID();
    await this.db.insert(groups).values({ id, name });
    return { id, name, memberIds: [], globalAdmin: false, projects: [] };
  }

  async updateGroup(id: string, input: GroupUpdate, actor: Access): Promise<GroupRecord | null> {
    const current = await this.getGroup(id);
    if (!current) {
      return null;
    }
    const grants = applyGroupGrantChanges(current, input, actor);
    await this.db.transaction(async (tx) => {
      await tx.update(groups).set({ name: input.name }).where(eq(groups.id, id));
      await tx.delete(groupMembers).where(eq(groupMembers.groupId, id));
      if (input.memberIds.length > 0) {
        await tx.insert(groupMembers).values(input.memberIds.map((userId) => ({ groupId: id, userId })));
      }
    });
    await this.writeGroupGrants(id, grants.globalAdmin, grants.projects);
    return this.getGroup(id);
  }

  async deleteGroup(id: string): Promise<boolean> {
    const deleted = await this.db.delete(groups).where(eq(groups.id, id)).returning({ id: groups.id });
    return deleted.length > 0;
  }

  async addGroupMember(groupId: string, userId: string): Promise<void> {
    await this.db.insert(groupMembers).values({ groupId, userId }).onConflictDoNothing();
  }

  async setGroupGrants(groupId: string, globalAdmin: boolean, projects: GroupProjectGrant[]): Promise<void> {
    await this.writeGroupGrants(groupId, globalAdmin, projects);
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

  private async writeGroupGrants(
    groupId: string,
    globalAdmin: boolean,
    projects: GroupProjectGrant[],
  ): Promise<void> {
    await this.db.delete(groupGrants).where(eq(groupGrants.groupId, groupId));
    if (globalAdmin) {
      await this.db.insert(groupGrants).values({
        id: randomUUID(),
        groupId,
        globalAdmin: true,
        projectId: null,
        roleKey: adminRoleKey,
      });
    }
    if (projects.length > 0) {
      await this.db.insert(groupGrants).values(
        projects.map((item) => ({
          id: randomUUID(),
          groupId,
          globalAdmin: false,
          projectId: item.projectId,
          roleKey: item.role,
        })),
      );
    }
  }

  private async loadAssignments(): Promise<Map<string, UserRoles>> {
    const people = await this.db.select({ id: users.id }).from(users);
    const roles = await this.db.select().from(roleAssignments);
    const memberships = await this.db.select().from(groupMembers);
    const grants = await this.db.select().from(groupGrants);
    const result = new Map<string, UserRoles>();
    for (const person of people) {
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
            roleKey: normalizeProjectRole(grant.roleKey ?? projectAdminRoleKey) ?? projectAdminRoleKey,
            groupId: null,
            projectId: grant.projectId,
          });
        }
      }
      const access = accessFrom(assignments);
      const projectsForUser = new Map<number, ProjectRole>();
      for (const assignment of assignments) {
        if (assignment.scope !== "project" || !assignment.projectId) {
          continue;
        }
        const role = normalizeProjectRole(assignment.roleKey);
        if (!role) {
          continue;
        }
        const previous = projectsForUser.get(assignment.projectId);
        if (!previous || roleRank(role) > roleRank(previous)) {
          projectsForUser.set(assignment.projectId, role);
        }
      }
      result.set(person.id, {
        superadmin: access.superadmin,
        globalAdmin: access.globalAdmin,
        projects: [...projectsForUser.entries()]
          .sort((left, right) => left[0] - right[0])
          .map(([projectId, role]) => ({ projectId, role })),
      });
    }
    return result;
  }

  private toDirectoryUser(
    person: { id: string; username: string; displayName: string; avatar: string },
    roles: UserRoles,
  ): DirectoryUser {
    return {
      id: person.id,
      username: person.username,
      displayName: person.displayName || person.username,
      avatar: person.avatar,
      roleScope: roleScopeLabel(roles),
      globalAdmin: roles.globalAdmin,
      superadmin: roles.superadmin,
      projectIds: roles.projects.map((item) => item.projectId),
      adminProjectIds: roles.projects.filter((item) => item.role === projectAdminRoleKey).map((item) => item.projectId),
    };
  }

  private toGroup(
    group: { id: string; name: string },
    members: { groupId: string; userId: string }[],
    grants: { groupId: string; globalAdmin: boolean; projectId: number | null; roleKey: string | null }[],
  ): GroupRecord {
    return {
      id: group.id,
      name: group.name,
      memberIds: members.filter((item) => item.groupId === group.id).map((item) => item.userId),
      globalAdmin: grants.some((grant) => grant.groupId === group.id && grant.globalAdmin),
      projects: grants
        .filter((grant) => grant.groupId === group.id && grant.projectId)
        .map((grant) => ({
          projectId: grant.projectId as number,
          role: normalizeProjectRole(grant.roleKey ?? projectAdminRoleKey) ?? projectAdminRoleKey,
        })),
    };
  }

  private async assertUsernameFree(username: string, exceptId?: string): Promise<void> {
    const rows = await this.db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
    if (rows[0] && rows[0].id !== exceptId) {
      throw new UsernameTakenError();
    }
  }
}

function emptyRoles(): UserRoles {
  return { superadmin: false, globalAdmin: false, projects: [] };
}

function roleRank(role: ProjectRole): number {
  if (role === "admin") {
    return 3;
  }
  if (role === "worker") {
    return 2;
  }
  return 1;
}
