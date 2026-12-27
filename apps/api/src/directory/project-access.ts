import {
  accessFrom,
  adminRoleKey,
  canManageGroup,
  resolveProjectRoles,
  type Access,
  type GroupRecord,
  type ProjectAccess,
  type RoleAssignment,
  type UserRoles,
} from "@qamelot/contracts";

import type { projectMembers, roleAssignments } from "../db/schema.js";

export function collectRoles(
  userIds: string[],
  roles: (typeof roleAssignments.$inferSelect)[],
  members: (typeof projectMembers.$inferSelect)[],
  groups: GroupRecord[],
): Map<string, UserRoles> {
  const result = new Map<string, UserRoles>();
  const projects = (assignments: RoleAssignment[]) => [...resolveProjectRoles(assignments)]
    .sort(([a], [b]) => a - b)
    .map(([projectId, role]) => ({ projectId, role }));

  for (const id of userIds) {
    const assigned: RoleAssignment[] = roles.filter((role) => role.userId === id)
      .map(({ scope, roleKey, groupId, projectId }) => ({
        scope: scope as RoleAssignment["scope"], roleKey, groupId, projectId,
      }));
    // Older memberships can predate explicit roles and still grant read access.
    for (const member of members.filter((item) => item.userId === id)) {
      assigned.push({ scope: "project", projectId: member.projectId, groupId: null, roleKey: "guest" });
    }
    const direct = { globalAdmin: accessFrom(assigned).globalAdmin, projects: projects(assigned) };
    const memberships = groups.filter((group) => group.memberIds.includes(id));
    for (const group of memberships) {
      if (group.globalAdmin) {
        assigned.push({ scope: "global", roleKey: adminRoleKey, groupId: null, projectId: null });
      }
      for (const { role, projectId } of group.projects) {
        assigned.push({ scope: "project", roleKey: role, groupId: group.id, projectId });
      }
    }
    const { superadmin, globalAdmin } = accessFrom(assigned);
    result.set(id, {
      superadmin, globalAdmin, projects: projects(assigned), direct,
      groups: memberships.map(({ id, name }) => ({ id, name })),
    });
  }
  return result;
}

export function projectAccess(
  projectId: number,
  actor: Access,
  users: { id: string; displayName: string; username: string }[],
  groups: GroupRecord[],
  roles: Map<string, UserRoles>,
): ProjectAccess {
  const inProject = (items: UserRoles["projects"]) => items.find((item) => item.projectId === projectId)?.role ?? null;
  return {
    users: users.filter(({ id }) =>
      actor.globalAdmin || roles.get(id)?.projects.some((item) => actor.projectIds.includes(item.projectId)),
    ).map(({ id, username, displayName }) => {
      const current = roles.get(id)!;
      return {
        id, username, displayName: displayName || username,
        role: inProject(current.direct?.projects ?? []),
        effective: current.superadmin ? "superadmin" : current.globalAdmin ? "globalAdmin" : inProject(current.projects),
        global: Boolean(current.direct?.globalAdmin),
        groups: groups.filter((group) => group.memberIds.includes(id)).flatMap((group) => {
          const role = group.globalAdmin ? "globalAdmin" as const : inProject(group.projects);
          return role ? [{ name: group.name, role }] : [];
        }),
      };
    }),
    groups: groups.filter((group) => canManageGroup(actor, group) || inProject(group.projects) || actor.globalAdmin)
      .map((group) => ({
        id: group.id, name: group.name, members: group.memberIds.length, role: inProject(group.projects),
        global: group.globalAdmin, editable: canManageGroup(actor, group),
      })),
  };
}
