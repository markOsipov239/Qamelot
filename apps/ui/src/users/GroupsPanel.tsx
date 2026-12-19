import { Alert, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import type { DirectoryUser, GroupRecord, Project } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { addGroupMember, createGroup, fetchGroups, setGroupGrants } from "../api";
import { DataError } from "../DataError";
import type { AppUser } from "../user/user";

export function GroupsPanel({
  user,
  users,
  projects,
}: {
  user: AppUser;
  users: DirectoryUser[];
  projects: Project[];
}) {
  const queryClient = useQueryClient();
  const groups = useQuery({ queryKey: ["groups"], queryFn: fetchGroups, retry: false });
  const [name, setName] = useState("");
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["groups"] });
    await queryClient.invalidateQueries({ queryKey: ["users"] });
  };
  const add = useMutation({
    mutationFn: () => createGroup(name),
    onSuccess: async () => {
      setName("");
      await refresh();
    },
  });

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Groups</Typography>
      {groups.error ? <DataError message={groups.error.message} /> : null}
      {groups.data?.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          user={user}
          users={users}
          projects={projects}
          onChanged={refresh}
        />
      ))}
      <TextField label="Group name" value={name} onChange={(event) => setName(event.target.value)} />
      {add.error ? <Alert severity="error">{add.error.message}</Alert> : null}
      <Button
        variant="outlined"
        disabled={add.isPending || name.trim().length === 0}
        onClick={() => add.mutate()}
        sx={{ alignSelf: "flex-start" }}
      >
        Add group
      </Button>
    </Stack>
  );
}

function GroupCard({
  group,
  user,
  users,
  projects,
  onChanged,
}: {
  group: GroupRecord;
  user: AppUser;
  users: DirectoryUser[];
  projects: Project[];
  onChanged: () => Promise<void>;
}) {
  const [memberId, setMemberId] = useState("");
  const member = useMutation({
    mutationFn: () => addGroupMember(group.id, memberId),
    onSuccess: onChanged,
  });
  const grants = useMutation({
    mutationFn: (next: { globalAdmin: boolean; projectIds: number[] }) =>
      setGroupGrants(group.id, next.globalAdmin, next.projectIds),
    onSuccess: onChanged,
  });

  return (
    <Stack spacing={0.5} sx={{ pl: 1 }}>
      <Typography>{group.name}</Typography>
      <Typography color="text.secondary">
        Members:{" "}
        {group.memberIds
          .map((id) => users.find((item) => item.id === id)?.username ?? id)
          .join(", ") || "none"}
      </Typography>
      <Stack direction="row" spacing={1}>
        <TextField
          select
          label="Member"
          value={memberId}
          onChange={(event) => setMemberId(event.target.value)}
          sx={{ minWidth: 180 }}
        >
          {users.map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.username}
            </MenuItem>
          ))}
        </TextField>
        <Button disabled={!memberId || member.isPending} onClick={() => member.mutate()}>
          Add member
        </Button>
      </Stack>
      {user.access.superadmin || group.globalAdmin ? (
        <FormControlLabel
          control={
            <Checkbox
              checked={group.globalAdmin}
              disabled={!user.access.superadmin}
              onChange={(event) =>
                grants.mutate({ globalAdmin: event.target.checked, projectIds: group.projectIds })
              }
            />
          }
          label="Grants global admin"
        />
      ) : null}
      {projects.map((project) => (
        <FormControlLabel
          key={project.id}
          control={
            <Checkbox
              checked={group.projectIds.includes(project.id)}
              onChange={(event) => {
                const projectIds = event.target.checked
                  ? [...group.projectIds, project.id]
                  : group.projectIds.filter((id) => id !== project.id);
                grants.mutate({ globalAdmin: group.globalAdmin, projectIds });
              }}
            />
          }
          label={`Grants admin of ${project.name}`}
        />
      ))}
      {member.error ? <Alert severity="error">{member.error.message}</Alert> : null}
      {grants.error ? <Alert severity="error">{grants.error.message}</Alert> : null}
    </Stack>
  );
}
