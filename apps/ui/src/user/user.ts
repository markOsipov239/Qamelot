import type { Access, CurrentUser } from "@qamelot/contracts";

/** Display name of the superadmin until profiles are edited in the product. */
export const superadminStub = {
  displayName: "Admin",
} as const;

export type AppUser = {
  username: string;
  displayName: string;
  isSuperadmin: boolean;
  access: Access;
};

/** When the database is down, the shell still opens so Database and Logs stay reachable. */
export const degradedAdmin: AppUser = {
  username: "admin",
  displayName: superadminStub.displayName,
  isSuperadmin: true,
  access: { superadmin: true, globalAdmin: true, projectIds: [], memberProjectIds: [] },
};

/**
 * Superadmin is the in-code stub. Every other account uses the name stored in the database.
 * The account name is the username until a separate display name exists.
 */
export function appUser(user: CurrentUser): AppUser {
  const superadmin = user.access.superadmin;
  return {
    username: user.username,
    displayName: superadmin ? superadminStub.displayName : user.username,
    isSuperadmin: superadmin,
    access: user.access,
  };
}
