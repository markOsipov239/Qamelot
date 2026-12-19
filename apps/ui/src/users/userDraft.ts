import type { UserWrite } from "@qamelot/contracts";

export type UserDraft = UserWrite & { password: string };

export const emptyUser: UserDraft = {
  username: "",
  displayName: "",
  avatar: "",
  password: "",
};

export function userDraftReady(value: UserDraft, passwordRequired = false): boolean {
  return (
    value.username.trim().length > 0 &&
    value.displayName.trim().length > 0 &&
    (!passwordRequired || value.password.length > 0)
  );
}
