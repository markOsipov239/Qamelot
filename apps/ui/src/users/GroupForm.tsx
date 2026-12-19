import { Alert, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from "@mui/material";
import type { DirectoryUser, GroupUpdate, Project } from "@qamelot/contracts";

import { DeleteButton } from "../confirm/DeleteButton";
import type { AppUser } from "../user/user";
import { RoleFields, type RoleDraft } from "./RoleFields";

export type GroupDraft = {
  name: string;
  memberIds: string[];
  roles: RoleDraft;
};

export const emptyGroup: GroupDraft = {
  name: "",
  memberIds: [],
  roles: { globalAdmin: false, projects: {} },
};

export function groupDraftFrom(group: GroupUpdate): GroupDraft {
  return {
    name: group.name,
    memberIds: group.memberIds,
    roles: {
      globalAdmin: group.globalAdmin,
      projects: Object.fromEntries(group.projects.map((item) => [item.projectId, item.role])),
    },
  };
}

export function GroupForm({
  user,
  users,
  projects,
  value,
  pending,
  error,
  submitLabel,
  onChange,
  onSubmit,
  onDelete,
}: {
  user: AppUser;
  users: DirectoryUser[];
  projects: Project[];
  value: GroupDraft;
  pending: boolean;
  error: string | null;
  submitLabel: string;
  onChange: (value: GroupDraft) => void;
  onSubmit: () => void;
  onDelete?: () => void;
}) {
  return (
    <Stack spacing={1.5}>
      <TextField
        label="Name"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <Typography variant="h6">Members</Typography>
      {users.map((item) => (
        <FormControlLabel
          key={item.id}
          control={
            <Checkbox
              checked={value.memberIds.includes(item.id)}
              onChange={(event) =>
                onChange({
                  ...value,
                  memberIds: event.target.checked
                    ? [...value.memberIds, item.id]
                    : value.memberIds.filter((id) => id !== item.id),
                })
              }
            />
          }
          label={`${item.displayName} (${item.username})`}
        />
      ))}
      {user.access.superadmin || value.roles.globalAdmin ? (
        <FormControlLabel
          control={
            <Checkbox
              checked={value.roles.globalAdmin}
              disabled={!user.access.superadmin}
              onChange={(event) =>
                onChange({ ...value, roles: { ...value.roles, globalAdmin: event.target.checked } })
              }
            />
          }
          label="Grants global admin"
        />
      ) : null}
      <RoleFields
        user={user}
        projects={projects}
        value={value.roles}
        showGlobalAdmin={false}
        onChange={(roles) => onChange({ ...value, roles })}
      />
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Stack direction="row" spacing={1}>
        <Button variant="contained" disabled={pending || value.name.trim().length === 0} onClick={onSubmit}>
          {submitLabel}
        </Button>
        {onDelete ? (
          <DeleteButton
            disabled={pending}
            title="Delete group"
            message={`Delete ${value.name || "this group"}? This cannot be undone.`}
            onConfirm={onDelete}
          />
        ) : null}
      </Stack>
    </Stack>
  );
}
