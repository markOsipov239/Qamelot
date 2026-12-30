import { Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { deleteUser, fetchProjects, fetchUser, fetchUserRoles, saveUser, saveUserRoles } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { directRoleDraft, emptyRoleDraft, rolesFromDraft } from "./RoleFields";
import { emptyUser, UserForm, type UserDraft } from "./UserForm";

export function UserEditPage({
  user,
  userId,
  onNavigate,
}: {
  user: AppUser;
  userId: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["user", userId], queryFn: () => fetchUser(userId), retry: false });
  const roles = useQuery({ queryKey: ["user-roles", userId], queryFn: () => fetchUserRoles(userId), retry: false });
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const [draft, setDraft] = useState<UserDraft>(emptyUser);
  const [roleDraft, setRoleDraft] = useState(emptyRoleDraft());

  useEffect(() => {
    if (profile.data) {
      setDraft({
        username: profile.data.username,
        displayName: profile.data.displayName,
        avatar: profile.data.avatar,
        email: profile.data.email,
        password: "",
      });
    }
  }, [profile.data]);

  useEffect(() => {
    if (roles.data) {
      setRoleDraft(directRoleDraft(roles.data));
    }
  }, [roles.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (user.access.globalAdmin) {
        await saveUser(userId, draft);
      }
      await saveUserRoles(userId, {
        globalAdmin: roleDraft.globalAdmin,
        projects: rolesFromDraft(roleDraft),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["user", userId] });
      await queryClient.invalidateQueries({ queryKey: ["user-roles", userId] });
      await queryClient.invalidateQueries({ queryKey: ["project-access"] });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      onNavigate("/admin/users");
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteUser(userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      onNavigate("/admin/users");
    },
  });

  return (
      <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        {profile.data?.displayName ?? "User"}
      </Typography>
      {profile.error ? <DataError message={profile.error.message} /> : null}
      {roles.error ? <DataError message={roles.error.message} /> : null}
      {profile.data && roles.data ? (
        <UserForm
          user={user}
          value={draft}
          roles={roleDraft}
          projects={projects.data ?? []}
          pending={save.isPending || remove.isPending}
          error={
            save.error instanceof Error
              ? save.error.message
              : remove.error instanceof Error
                ? remove.error.message
                : null
          }
          submitLabel="Save"
          profileEditable={user.access.globalAdmin}
          rolesEditable
          superadmin={roles.data.superadmin}
          onChange={setDraft}
          onRoles={setRoleDraft}
          onSubmit={() => save.mutate()}
          onCancel={() => onNavigate("/admin/users")}
          onDelete={
            user.access.globalAdmin && !roles.data.superadmin && user.id !== userId
              ? () => remove.mutate()
              : undefined
          }
        />
      ) : null}
    </Stack>
  );
}
