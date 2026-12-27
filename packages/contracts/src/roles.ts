export const roleScopes = ["global", "group", "project"] as const;

export type RoleScope = (typeof roleScopes)[number];

export const superadminRoleKey = "superadmin";
export const adminRoleKey = "admin";
export const projectAdminRoleKey = "admin";
export const projectEditorRoleKey = "editor";
export const projectWorkerRoleKey = "worker";
export const projectGuestRoleKey = "guest";
export const legacyProjectAdminRoleKey = "project-admin";

export const projectRoles = [projectGuestRoleKey, projectWorkerRoleKey, projectEditorRoleKey, projectAdminRoleKey] as const;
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
  if (roleKey === projectWorkerRoleKey || roleKey === projectGuestRoleKey || roleKey === projectEditorRoleKey) {
    return roleKey;
  }
  return null;
}

export type Access = {
  superadmin: boolean;
  globalAdmin: boolean;
  projectIds: number[];
  editorProjectIds?: number[];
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
  const resolved = resolveProjectRoles(assignments);
  const idsAtLeast = (minimum: ProjectRole) =>
    [...resolved].filter(([, role]) => projectRoles.indexOf(role) >= projectRoles.indexOf(minimum)).map(([id]) => id);
  const editorProjectIds = idsAtLeast("editor");
  return {
    superadmin,
    globalAdmin,
    projectIds: idsAtLeast("admin"),
    ...(editorProjectIds.length ? { editorProjectIds } : {}),
    workerProjectIds: idsAtLeast("worker"),
    memberProjectIds: [...resolved.keys()],
  };
}

/** A group grant takes precedence over a direct role. Across groups the highest grant wins. */
export function resolveProjectRoles(assignments: readonly RoleAssignment[]): Map<number, ProjectRole> {
  const direct = new Map<number, ProjectRole>();
  const inherited = new Map<number, ProjectRole>();
  for (const { scope, projectId, groupId, roleKey } of assignments) {
    if (scope !== "project" || !projectId) continue;
    const role = normalizeProjectRole(roleKey);
    if (!role) continue;
    const grants = groupId ? inherited : direct;
    const previous = grants.get(projectId);
    if (!previous || projectRoles.indexOf(role) > projectRoles.indexOf(previous)) grants.set(projectId, role);
  }
  return new Map([...direct, ...inherited]);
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

export function canEditTms(access: Access, projectId: number): boolean {
  return canAdminProject(access, projectId) || Boolean(access.editorProjectIds?.includes(projectId));
}

export function canActInProject(access: Access, projectId: number): boolean {
  return canEditTms(access, projectId) || access.workerProjectIds.includes(projectId);
}

export function canViewProject(access: Access, projectId: number): boolean {
  return (
    canActInProject(access, projectId) ||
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
  applicable.sort((left, right) =>
    scopePriority[right.scope] - scopePriority[left.scope] ||
    Number(isSuperadmin(right)) - Number(isSuperadmin(left)) ||
    Number(Boolean(right.groupId)) - Number(Boolean(left.groupId)) ||
    projectRoles.indexOf(right.roleKey as ProjectRole) - projectRoles.indexOf(left.roleKey as ProjectRole),
  );
  return applicable[0] ?? null;
}
