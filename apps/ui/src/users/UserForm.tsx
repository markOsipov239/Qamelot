import { Alert, Button, Stack, TextField } from "@mui/material";
import type { Project } from "@qamelot/contracts";

import { AvatarField } from "../avatar/AvatarField";
import { DeleteButton } from "../confirm/DeleteButton";
import type { AppUser } from "../user/user";
import { RoleFields, type RoleDraft } from "./RoleFields";
import { userDraftReady, type UserDraft } from "./userDraft";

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
  onDelete?: () => void;
}) {
  const canSave = !profileEditable || userDraftReady(value, passwordRequired);

  return (
    <Stack spacing={1.5}>
      <AvatarField
        name={value.displayName || value.username}
        avatar={value.avatar}
        pending={pending}
        disabled={!profileEditable}
        onChange={(avatar) => onChange({ ...value, avatar })}
      />
      <TextField
        label="Login"
        value={value.username}
        disabled={!profileEditable}
        onChange={(event) => onChange({ ...value, username: event.target.value })}
      />
      <TextField
        label="Display name"
        value={value.displayName}
        disabled={!profileEditable}
        onChange={(event) => onChange({ ...value, displayName: event.target.value })}
      />
      <TextField
        label="Email"
        type="email"
        value={value.email ?? ""}
        disabled={!profileEditable}
        onChange={(event) => onChange({ ...value, email: event.target.value })}
      />
      {profileEditable ? (
        <TextField
          label="Password"
          type="password"
          value={value.password}
          helperText={passwordRequired ? undefined : "Leave blank to keep the current password"}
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
      <Stack direction="row" spacing={1}>
        {!hideSubmit && (profileEditable || rolesEditable) ? (
          <Button variant="contained" disabled={pending || !canSave} onClick={onSubmit}>
            {submitLabel}
          </Button>
        ) : null}
        {onDelete ? (
          <DeleteButton
            disabled={pending}
            title="Delete user"
            message={`Delete ${value.displayName || value.username || "this user"}? This cannot be undone.`}
            onConfirm={onDelete}
          />
        ) : null}
      </Stack>
    </Stack>
  );
}
