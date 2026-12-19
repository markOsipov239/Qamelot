export const roleScopes = ["global", "group", "project"] as const;

export type RoleScope = (typeof roleScopes)[number];

export const superadminRoleKey = "superadmin";
export const adminRoleKey = "admin";
export const projectAdminRoleKey = "admin";
export const projectWorkerRoleKey = "worker";
export const projectGuestRoleKey = "guest";
export const legacyProjectAdminRoleKey = "project-admin";

export const projectRoles = [projectGuestRoleKey, projectWorkerRoleKey, projectAdminRoleKey] as const;
export type ProjectRole = (typeof projectRoles)[number];

export function isSuperadmin(role: { scope: RoleScope; roleKey: string } | null): boolean {
  return role?.scope === "global" && role.roleKey === superadminRoleKey;
}

export function isProjectAdminRole(roleKey: string): boolean {
  return roleKey === projectAdminRoleKey || roleKey === legacyProjectAdminRoleKey;
}

export function isProjectRole(roleKey: string): roleKey is ProjectRole {
  return (projectRoles as readonly string[]).includes(roleKey) || roleKey === legacyProjectAdminRoleKey;
}

export function normalizeProjectRole(roleKey: string): ProjectRole | null {
  if (roleKey === legacyProjectAdminRoleKey || roleKey === projectAdminRoleKey) {
    return projectAdminRoleKey;
  }
  if (roleKey === projectWorkerRoleKey || roleKey === projectGuestRoleKey) {
    return roleKey;
  }
  return null;
}

export type Access = {
  superadmin: boolean;
  globalAdmin: boolean;
  projectIds: number[];
  workerProjectIds: number[];
  memberProjectIds: number[];
};

export function accessFrom(assignments: readonly RoleAssignment[]): Access {
  const superadmin = assignments.some(
    (assignment) => assignment.scope === "global" && assignment.roleKey === superadminRoleKey,
  );
  const globalAdmin =
    superadmin ||
    assignments.some((assignment) => assignment.scope === "global" && assignment.roleKey === adminRoleKey);
  const projectIds = uniqueIds(
    assignments
      .filter(
        (assignment) =>
          assignment.scope === "project" && isProjectAdminRole(assignment.roleKey) && assignment.projectId,
      )
      .map((assignment) => assignment.projectId as number),
  );
  const workerProjectIds = uniqueIds(
    assignments
      .filter((assignment) => {
        if (assignment.scope !== "project" || !assignment.projectId) {
          return false;
        }
        const role = normalizeProjectRole(assignment.roleKey);
        return role === projectAdminRoleKey || role === projectWorkerRoleKey;
      })
      .map((assignment) => assignment.projectId as number),
  );
  const memberProjectIds = uniqueIds(
    assignments
      .filter(
        (assignment) =>
          assignment.scope === "project" && assignment.projectId && isProjectRole(assignment.roleKey),
      )
      .map((assignment) => assignment.projectId as number),
  );
  return { superadmin, globalAdmin, projectIds, workerProjectIds, memberProjectIds };
}

function uniqueIds(ids: number[]): number[] {
  return [...new Set(ids)];
}

export function canOpenAdmin(access: Access): boolean {
  return access.globalAdmin || access.projectIds.length > 0;
}

export function canOpenGlobalAdminPage(access: Access): boolean {
  return access.globalAdmin;
}

export function canOpenProjectPage(access: Access): boolean {
  return access.globalAdmin || access.projectIds.length > 0;
}

export function canAdminProject(access: Access, projectId: number): boolean {
  return access.globalAdmin || access.projectIds.includes(projectId);
}

export function canActInProject(access: Access, projectId: number): boolean {
  return access.globalAdmin || access.workerProjectIds.includes(projectId) || access.projectIds.includes(projectId);
}

export function canViewProject(access: Access, projectId: number): boolean {
  return (
    access.globalAdmin ||
    access.projectIds.includes(projectId) ||
    access.workerProjectIds.includes(projectId) ||
    access.memberProjectIds.includes(projectId)
  );
}

export type RoleAssignment = {
  scope: RoleScope;
  roleKey: string;
  groupId: string | null;
  projectId: number | null;
};

export type RoleContext = {
  groupId?: string | null;
  projectId?: number | null;
};

const scopePriority: Record<RoleScope, number> = {
  global: 3,
  group: 2,
  project: 1,
};

function applies(assignment: RoleAssignment, context: RoleContext): boolean {
  if (assignment.scope === "global") {
    return true;
  }
  if (assignment.scope === "group") {
    return context.groupId != null && assignment.groupId === context.groupId;
  }
  return context.projectId != null && assignment.projectId === context.projectId;
}

export function effectiveRole(
  assignments: readonly RoleAssignment[],
  context: RoleContext = {},
): RoleAssignment | null {
  const applicable = assignments.filter((assignment) => applies(assignment, context));
  applicable.sort((left, right) => scopePriority[right.scope] - scopePriority[left.scope]);
  return applicable[0] ?? null;
}
