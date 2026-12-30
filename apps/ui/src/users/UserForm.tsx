import { Alert, Box, Button, Stack, TextField } from "@mui/material";
import type { Project } from "@qamelot/contracts";
import { useState } from "react";

import { AvatarField } from "../avatar/AvatarField";
import { DeleteButton } from "../confirm/DeleteButton";
import type { AppUser } from "../user/user";
import { RoleFields, type RoleDraft } from "./RoleFields";
import { userDraftErrors, userDraftReady, type UserDraft, type UserDraftField } from "./userDraft";

export { emptyUser, userDraftReady, type UserDraft } from "./userDraft";

export function UserForm({
  user,
  value,
  roles,
  projects,
  pending,
  error,
  submitLabel,
  profileEditable,
  rolesEditable,
  passwordRequired = false,
  superadmin = false,
  hideSubmit = false,
  onChange,
  onRoles,
  onSubmit,
  onCancel,
  onDelete,
}: {
  user: AppUser;
  value: UserDraft;
  roles: RoleDraft;
  projects: Project[];
  pending: boolean;
  error: string | null;
  submitLabel: string;
  profileEditable: boolean;
  rolesEditable: boolean;
  passwordRequired?: boolean;
  superadmin?: boolean;
  hideSubmit?: boolean;
  onChange: (value: UserDraft) => void;
  onRoles: (value: RoleDraft) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const [touched, setTouched] = useState<Partial<Record<UserDraftField, boolean>>>({});
  const canSave = !profileEditable || userDraftReady(value, passwordRequired);
  const issues: ReturnType<typeof userDraftErrors> = profileEditable ? userDraftErrors(value, passwordRequired) : {};
  const shownIssue = (field: UserDraftField, fieldValue: string) =>
    touched[field] || fieldValue.length > 0 ? issues[field] : undefined;
  const usernameIssue = shownIssue("username", value.username);
  const displayNameIssue = shownIssue("displayName", value.displayName);
  const emailIssue = shownIssue("email", value.email ?? "");
  const passwordIssue = shownIssue("password", value.password);

  return (
    <Stack spacing={1.5}>
      <AvatarField
        name={value.displayName || value.username}
        avatar={value.avatar}
        pending={pending}
        disabled={!profileEditable}
        onChange={(avatar) => onChange({ ...value, avatar })}
      />
      {issues.avatar ? <Alert severity="error">{issues.avatar}</Alert> : null}
      <TextField
        label="Login"
        value={value.username}
        error={Boolean(usernameIssue)}
        helperText={usernameIssue}
        disabled={!profileEditable}
        onBlur={() => setTouched((current) => ({ ...current, username: true }))}
        onChange={(event) => onChange({ ...value, username: event.target.value })}
      />
      <TextField
        label="Display name"
        value={value.displayName}
        error={Boolean(displayNameIssue)}
        helperText={displayNameIssue}
        disabled={!profileEditable}
        onBlur={() => setTouched((current) => ({ ...current, displayName: true }))}
        onChange={(event) => onChange({ ...value, displayName: event.target.value })}
      />
      <TextField
        label="Email"
        type="email"
        value={value.email ?? ""}
        error={Boolean(emailIssue)}
        helperText={emailIssue}
        disabled={!profileEditable}
        onBlur={() => setTouched((current) => ({ ...current, email: true }))}
        onChange={(event) => onChange({ ...value, email: event.target.value })}
      />
      {profileEditable ? (
        <TextField
          label="Password"
          type="password"
          value={value.password}
          error={Boolean(passwordIssue)}
          helperText={passwordIssue ?? (passwordRequired ? undefined : "Leave blank to keep the current password")}
          onBlur={() => setTouched((current) => ({ ...current, password: true }))}
          onChange={(event) => onChange({ ...value, password: event.target.value })}
        />
      ) : null}
      {rolesEditable ? <RoleFields
        user={user}
        projects={projects}
        value={roles}
        superadmin={superadmin}
        disabled={!rolesEditable}
        onChange={onRoles}
      /> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
      {!hideSubmit ? (
        <Stack direction="row" alignItems="center" spacing={1}>
          {onCancel ? <Button disabled={pending} onClick={onCancel}>Cancel</Button> : null}
          {onDelete ? (
            <DeleteButton
              disabled={pending}
              title="Delete user"
              message={`Delete ${value.displayName || value.username || "this user"}? This cannot be undone.`}
              onConfirm={onDelete}
            />
          ) : null}
          <Box sx={{ flex: 1 }} />
          {profileEditable || rolesEditable ? (
            <Button variant="contained" disabled={pending || !canSave} onClick={onSubmit}>
              {submitLabel}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
