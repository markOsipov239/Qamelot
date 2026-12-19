import type { Access, DirectoryUser } from "@qamelot/contracts";

export function visibleUsers(users: readonly DirectoryUser[], access: Access): DirectoryUser[] {
  if (access.globalAdmin) {
    return [...users];
  }
  return users.filter((user) => user.projectIds.some((projectId) => access.projectIds.includes(projectId)));
}
