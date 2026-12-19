import { canManageGroup, type Access, type DirectoryUser, type GroupRecord } from "@qamelot/contracts";

export function visibleUsers(users: readonly DirectoryUser[], access: Access): DirectoryUser[] {
  if (access.globalAdmin) {
    return [...users];
  }
  return users.filter((user) => user.projectIds.some((projectId) => access.projectIds.includes(projectId)));
}

export function visibleGroups(groups: readonly GroupRecord[], access: Access): GroupRecord[] {
  if (access.globalAdmin) {
    return [...groups];
  }
  return groups.filter(
    (group) =>
      canManageGroup(access, group) ||
      group.projects.some((item) => access.projectIds.includes(item.projectId)),
  );
}
