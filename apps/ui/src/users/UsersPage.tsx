import { Alert, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  createUser,
  fetchProjects,
  fetchUsers,
  setGlobalAdmin,
  setProjectAdmin,
} from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { GroupsPanel } from "./GroupsPanel";

export function UsersPage({ user }: { user: AppUser }) {
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: fetchUsers, retry: false });
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["users"] });
  };
  const add = useMutation({
    mutationFn: () => createUser(username, password),
    onSuccess: async () => {
      setUsername("");
      setPassword("");
      await refresh();
    },
  });
  const admin = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setGlobalAdmin(id, enabled),
    onSuccess: refresh,
  });
  const projectAdmin = useMutation({
    mutationFn: ({ userId, projectId, enabled }: { userId: string; projectId: number; enabled: boolean }) =>
      setProjectAdmin(userId, projectId, enabled),
    onSuccess: refresh,
  });

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Users
      </Typography>
      {users.error ? <DataError message={users.error.message} /> : null}
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {users.data?.map((item) => (
        <Stack key={item.id} spacing={0.5}>
          <Typography>
            {item.username}
            {item.superadmin ? " · superadmin" : item.globalAdmin ? " · admin" : ""}
          </Typography>
          {user.access.globalAdmin && !item.superadmin ? (
            <FormControlLabel
              control={
                <Checkbox
                  checked={item.globalAdmin}
                  disabled={item.globalAdmin && !user.access.superadmin}
                  onChange={(event) => admin.mutate({ id: item.id, enabled: event.target.checked })}
                />
              }
              label="Global admin"
            />
          ) : null}
          {projects.data
            ?.filter((project) => user.access.globalAdmin || user.access.projectIds.includes(project.id))
            .map((project) => (
              <FormControlLabel
                key={project.id}
                control={
                  <Checkbox
                    checked={item.adminProjectIds.includes(project.id)}
                    onChange={(event) =>
                      projectAdmin.mutate({
                        userId: item.id,
                        projectId: project.id,
                        enabled: event.target.checked,
                      })
                    }
                  />
                }
                label={`Admin of ${project.name}`}
              />
            ))}
        </Stack>
      ))}
      {admin.error ? <Alert severity="error">{admin.error.message}</Alert> : null}
      {projectAdmin.error ? <Alert severity="error">{projectAdmin.error.message}</Alert> : null}
      {user.access.globalAdmin ? (
        <Stack spacing={1}>
          <TextField label="Username" value={username} onChange={(event) => setUsername(event.target.value)} />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {add.error ? <Alert severity="error">{add.error.message}</Alert> : null}
          <Button
            variant="contained"
            disabled={add.isPending || username.trim().length === 0 || password.length === 0}
            onClick={() => add.mutate()}
            sx={{ alignSelf: "flex-start" }}
          >
            Add user
          </Button>
          <GroupsPanel user={user} users={users.data ?? []} projects={projects.data ?? []} />
        </Stack>
      ) : null}
    </Stack>
  );
}
