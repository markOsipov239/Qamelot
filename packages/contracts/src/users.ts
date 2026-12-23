import { z } from "zod";

import { projectAvatarLimit, projectIdSchema } from "./projects.js";
import {
  canAdminProject,
  projectRoles,
  type Access,
  type ProjectRole,
} from "./roles.js";

export const userNameLimit = 80;
export const userPasswordLimit = 200;
export const userAvatarLimit = projectAvatarLimit;
const userEmailSchema = z.union([z.literal(""), z.string().trim().email().max(254)]);

export const projectRoleSchema = z.enum(projectRoles);

export const userProjectRoleSchema = z.object({
  projectId: projectIdSchema,
  role: projectRoleSchema,
});

export const directoryUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatar: z.string(),
  roleScope: z.string(),
  globalAdmin: z.boolean(),
  superadmin: z.boolean(),
  projectIds: z.array(projectIdSchema),
  adminProjectIds: z.array(projectIdSchema),
});

export const directorySchema = z.object({
  users: z.array(directoryUserSchema),
});

export const userProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatar: z.string(),
  email: userEmailSchema.optional(),
});

export const userRolesSchema = z.object({
  superadmin: z.boolean(),
  globalAdmin: z.boolean(),
  projects: z.array(userProjectRoleSchema),
});

export const createUserSchema = z.object({
  username: z.string().trim().min(1).max(userNameLimit),
  password: z.string().min(1).max(userPasswordLimit),
  displayName: z.string().trim().max(userNameLimit).optional(),
  avatar: z.string().max(userAvatarLimit).optional(),
  email: userEmailSchema.optional(),
});

export const userWriteSchema = z.object({
  username: z.string().trim().min(1).max(userNameLimit),
  displayName: z.string().trim().min(1).max(userNameLimit),
  avatar: z.string().max(userAvatarLimit),
  email: userEmailSchema.optional(),
  password: z.string().max(userPasswordLimit).optional(),
});

export const userRolesWriteSchema = z.object({
  globalAdmin: z.boolean(),
  projects: z.array(userProjectRoleSchema),
});

export const globalAdminSchema = z.object({
  globalAdmin: z.boolean(),
});

export const groupProjectGrantSchema = z.object({
  projectId: projectIdSchema,
  role: projectRoleSchema,
});

export const groupSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  memberIds: z.array(z.string().uuid()),
  globalAdmin: z.boolean(),
  projects: z.array(groupProjectGrantSchema),
});

export const groupListSchema = z.object({
  groups: z.array(groupSchema),
});

export const groupWriteSchema = z.object({
  name: z.string().trim().min(1).max(userNameLimit),
});

export const groupGrantSchema = z.object({
  globalAdmin: z.boolean(),
  projects: z.array(groupProjectGrantSchema),
});

export const groupMemberSchema = z.object({
  userId: z.string().uuid(),
});

export const groupUpdateSchema = z.object({
  name: z.string().trim().min(1).max(userNameLimit),
  memberIds: z.array(z.string().uuid()),
  globalAdmin: z.boolean(),
  projects: z.array(groupProjectGrantSchema),
});

export type DirectoryUser = z.infer<typeof directoryUserSchema>;
export type UserProfile = z.infer<typeof userProfileSchema>;
export type UserRoles = z.infer<typeof userRolesSchema>;
export type UserRolesWrite = z.infer<typeof userRolesWriteSchema>;
export type UserWrite = z.infer<typeof userWriteSchema>;
export type GroupRecord = z.infer<typeof groupSchema>;
export type GroupProjectGrant = z.infer<typeof groupProjectGrantSchema>;
export type GroupUpdate = z.infer<typeof groupUpdateSchema>;

export function roleScopeLabel(roles: UserRoles): string {
  const parts: string[] = [];
  if (roles.superadmin) {
    parts.push("Superadmin");
  } else if (roles.globalAdmin) {
    parts.push("Global admin");
  }
  for (const item of roles.projects) {
    parts.push(`Project ${item.projectId} ${item.role}`);
  }
  return parts.join(" · ") || "No roles";
}

export function applyUserRoleChanges(
  current: UserRoles,
  requested: UserRolesWrite,
  actor: Access,
): UserRoles {
  const globalAdmin = nextGlobalAdmin(current, requested.globalAdmin, actor);
  const kept = current.projects.filter((item) => !canAdminProject(actor, item.projectId));
  const changed = requested.projects.filter((item) => canAdminProject(actor, item.projectId));
  const projects = mergeProjectRoles([...kept, ...changed]);
  return {
    superadmin: current.superadmin,
    globalAdmin: current.superadmin || globalAdmin,
    projects,
  };
}

function nextGlobalAdmin(current: UserRoles, requested: boolean, actor: Access): boolean {
  if (current.superadmin) {
    return true;
  }
  if (requested === current.globalAdmin) {
    return current.globalAdmin;
  }
  if (requested && actor.globalAdmin) {
    return true;
  }
  if (!requested && actor.superadmin) {
    return false;
  }
  return current.globalAdmin;
}

export function canManageGroup(access: Access, group: Pick<GroupRecord, "globalAdmin" | "projects">): boolean {
  if (access.globalAdmin) {
    return true;
  }
  if (group.globalAdmin) {
    return false;
  }
  return group.projects.every((item) => canAdminProject(access, item.projectId));
}

export function applyGroupGrantChanges(
  current: Pick<GroupRecord, "globalAdmin" | "projects">,
  requested: { globalAdmin: boolean; projects: GroupProjectGrant[] },
  actor: Access,
): { globalAdmin: boolean; projects: GroupProjectGrant[] } {
  const kept = current.projects.filter((item) => !canAdminProject(actor, item.projectId));
  const changed = requested.projects.filter((item) => canAdminProject(actor, item.projectId));
  return {
    globalAdmin: actor.superadmin ? requested.globalAdmin : current.globalAdmin,
    projects: mergeProjectRoles([...kept, ...changed]),
  };
}

function mergeProjectRoles(
  items: readonly { projectId: number; role: ProjectRole }[],
): { projectId: number; role: ProjectRole }[] {
  const byProject = new Map<number, ProjectRole>();
  for (const item of items) {
    byProject.set(item.projectId, item.role);
  }
  return [...byProject.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([projectId, role]) => ({ projectId, role }));
}
