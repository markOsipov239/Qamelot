import type { Access, CurrentUser } from "@qamelot/contracts";

export type AppUser = {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  isSuperadmin: boolean;
  access: Access;
};

/** When the database is down, the shell still opens so Database and Logs stay reachable. */
export const degradedAdmin: AppUser = {
  id: "00000000-0000-4000-8000-000000000000",
  username: "admin",
  displayName: "Admin",
  avatar: "",
  isSuperadmin: true,
  access: {
    superadmin: true,
    globalAdmin: true,
    projectIds: [],
    workerProjectIds: [],
    memberProjectIds: [],
  },
};

export function appUser(user: CurrentUser): AppUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    avatar: user.avatar,
    isSuperadmin: user.access.superadmin,
    access: user.access,
  };
}
