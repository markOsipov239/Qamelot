import { Alert, Autocomplete, Box, Button, Checkbox, createFilterOptions, FormControlLabel, IconButton, Pagination, Stack, TextField, Typography } from "@mui/material";
import type { DirectoryUser, GroupUpdate, Project } from "@qamelot/contracts";
import { useState } from "react";
import { X } from "lucide-react";

import { DeleteButton } from "../confirm/DeleteButton";
import type { AppUser } from "../user/user";
import { RoleFields, type RoleDraft } from "./RoleFields";

const filterMemberOptions = createFilterOptions<DirectoryUser>({ limit: 50 });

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
  const [memberSearch, setMemberSearch] = useState("");
  const [memberPage, setMemberPage] = useState(1);
  const memberPageSize = 10;
  const userById = new Map(users.map((item) => [item.id, item]));
  const selectedMembers = value.memberIds
    .map((id) => ({ id, user: userById.get(id) }))
    .sort((left, right) => (left.user?.displayName ?? left.id).localeCompare(right.user?.displayName ?? right.id));
  const visibleMembers = selectedMembers.slice((memberPage - 1) * memberPageSize, memberPage * memberPageSize);
  const updateMembers = (memberIds: string[]) => {
    onChange({ ...value, memberIds });
    setMemberPage((page) => Math.min(page, Math.max(1, Math.ceil(memberIds.length / memberPageSize))));
  };

  return (
    <Stack spacing={1.5}>
      <TextField
        label="Name"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <Typography variant="h6">Members</Typography>
      <Autocomplete
        size="small"
        options={users.filter((item) => !value.memberIds.includes(item.id))}
        value={null}
        inputValue={memberSearch}
        onInputChange={(_, input) => setMemberSearch(input)}
        filterOptions={(options, state) => state.inputValue.trim() ? filterMemberOptions(options, state) : []}
        onChange={(_, item) => {
          if (item) updateMembers([...value.memberIds, item.id]);
          setMemberSearch("");
        }}
        getOptionLabel={(item) => `${item.displayName} (@${item.username})`}
        isOptionEqualToValue={(left, right) => left.id === right.id}
        renderInput={(params) => <TextField {...params} label="Add member" placeholder="Search users" />}
        noOptionsText={memberSearch.trim() ? "No matching users" : "Start typing to search"}
      />
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="body2" color="text.secondary">
          {value.memberIds.length} {value.memberIds.length === 1 ? "member" : "members"}
        </Typography>
      </Stack>
      {visibleMembers.length ? visibleMembers.map(({ id, user: member }) => (
        <Stack key={id} direction="row" alignItems="center" justifyContent="space-between" sx={{ py: 0.5, borderBottom: 1, borderColor: "divider" }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ overflowWrap: "anywhere" }}>{member?.displayName ?? "Unknown user"}</Typography>
            <Typography variant="body2" color="text.secondary">{member ? `@${member.username}` : id}</Typography>
          </Box>
          <IconButton size="small" aria-label={`Remove ${member?.displayName ?? "user"} from group`}
            onClick={() => updateMembers(value.memberIds.filter((memberId) => memberId !== id))}>
            <X size={16} aria-hidden />
          </IconButton>
        </Stack>
      )) : (
        <Typography variant="body2" color="text.secondary">No members in this group</Typography>
      )}
      {selectedMembers.length > memberPageSize ? (
        <Stack direction="row" justifyContent="flex-end">
          <Pagination size="small" count={Math.ceil(selectedMembers.length / memberPageSize)} page={memberPage}
            onChange={(_, page) => setMemberPage(page)} showFirstButton showLastButton />
        </Stack>
      ) : null}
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
