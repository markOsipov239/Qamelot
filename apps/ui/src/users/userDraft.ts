import { userWriteSchema, type UserWrite } from "@qamelot/contracts";

export type UserDraft = UserWrite & { password: string };

export const emptyUser: UserDraft = {
  username: "",
  displayName: "",
  avatar: "",
  password: "",
};

export type UserDraftField = "username" | "displayName" | "avatar" | "email" | "password";

export function userDraftErrors(value: UserDraft, passwordRequired = false): Partial<Record<UserDraftField, string>> {
  const parsed = userWriteSchema.safeParse(value);
  const errors: Partial<Record<UserDraftField, string>> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && field in value && !errors[field as UserDraftField]) {
        errors[field as UserDraftField] = issue.message;
      }
    }
  }
  if (passwordRequired && !value.password) {
    errors.password = "Password is required";
  }
  return errors;
}

export function userDraftReady(value: UserDraft, passwordRequired = false): boolean {
  return Object.keys(userDraftErrors(value, passwordRequired)).length === 0;
}
