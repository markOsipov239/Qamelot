import { randomUUID } from "node:crypto";

import {
  adminRoleKey,
  normalizeProjectRole,
  projectAdminRoleKey,
  superadminRoleKey,
  type RoleAssignment,
  type RoleScope,
} from "@qamelot/contracts";
import { and, eq, gt, inArray } from "drizzle-orm";

import type { AppDatabase } from "../db/database.js";
import {
  groupGrants,
  groupMembers,
  identities,
  projectMembers,
  roleAssignments,
  sessions,
  users,
} from "../db/schema.js";
import type { AuthStore, LocalUser, StoredSession, SuperadminStore } from "./auth.store.js";

const scopes = new Set<RoleScope>(["global", "group", "project"]);

function asScope(value: string): RoleScope {
  if (!scopes.has(value as RoleScope)) {
    throw new Error(`Неизвестная область роли: ${value}`);
  }
  return value as RoleScope;
}

export class DrizzleAuthStore implements AuthStore, SuperadminStore {
  constructor(private readonly db: AppDatabase) {}

  async findLocalUser(username: string): Promise<LocalUser | null> {
    const rows = await this.db
      .select({
        id: users.id,
        username: users.username,
        passwordHash: identities.passwordHash,
      })
      .from(identities)
      .innerJoin(users, eq(users.id, identities.userId))
      .where(and(eq(identities.provider, "local"), eq(identities.subject, username)))
      .limit(1);
    const row = rows[0];
    if (!row?.passwordHash) {
      return null;
    }
    return { id: row.id, username: row.username, passwordHash: row.passwordHash };
  }

  async createLocalSuperadmin(input: { username: string; passwordHash: string }): Promise<void> {
    const userId = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        username: input.username,
        displayName: "Admin",
        avatar: "",
      });
      await tx.insert(identities).values({
        id: randomUUID(),
        userId,
        provider: "local",
        subject: input.username,
        passwordHash: input.passwordHash,
      });
      await tx.insert(roleAssignments).values({
        id: randomUUID(),
        userId,
        scope: "global",
        roleKey: superadminRoleKey,
        groupId: null,
        projectId: null,
      });
    });
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.db.insert(sessions).values({
      id: randomUUID(),
      userId,
      tokenHash,
      expiresAt,
    });
  }

  async findSession(tokenHash: string, now: Date): Promise<StoredSession | null> {
    const rows = await this.db
      .select({
        userId: users.id,
        username: users.username,
        displayName: users.displayName,
        avatar: users.avatar,
        rules: users.agentRules,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }
    const assigned = await this.db
      .select()
      .from(roleAssignments)
      .where(eq(roleAssignments.userId, row.userId));
    const assignments: RoleAssignment[] = assigned.map((item) => ({
      scope: asScope(item.scope),
      roleKey: item.roleKey,
      groupId: item.groupId,
      projectId: item.projectId,
    }));
    const memberships = await this.db
      .select({ groupId: groupMembers.groupId })
      .from(groupMembers)
      .where(eq(groupMembers.userId, row.userId));
    const groupIds = memberships.map((item) => item.groupId);
    if (groupIds.length > 0) {
      const grants = await this.db.select().from(groupGrants).where(inArray(groupGrants.groupId, groupIds));
      for (const grant of grants) {
        if (grant.globalAdmin) {
          assignments.push({
            scope: "global",
            roleKey: adminRoleKey,
            groupId: null,
            projectId: null,
          });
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
    }
    const membershipsInProjects = await this.db
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.userId, row.userId));
    return {
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      avatar: row.avatar,
      rules: row.rules,
      assignments,
      memberProjectIds: membershipsInProjects.map((item) => item.projectId),
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  async saveUserRules(userId: string, rules: string): Promise<void> {
    await this.db.update(users).set({ agentRules: rules }).where(eq(users.id, userId));
  }
}
