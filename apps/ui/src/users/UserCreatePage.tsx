import { Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { createUser, fetchProjects } from "../api";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyRoleDraft } from "./RoleFields";
import { emptyUser, UserForm } from "./UserForm";

export function UserCreatePage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const [draft, setDraft] = useState(emptyUser);
  const save = useMutation({
    mutationFn: () =>
      createUser({
        username: draft.username,
        password: draft.password,
        displayName: draft.displayName || draft.username,
        avatar: draft.avatar,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      onNavigate(`/admin/users/${created.id}`);
    },
  });

  if (!user.access.globalAdmin) {
    return <Typography>This page is available to a global admin.</Typography>;
  }

  return (
      <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        New user
      </Typography>
      <UserForm
        user={user}
        value={draft}
        roles={emptyRoleDraft()}
        projects={projects.data ?? []}
        pending={save.isPending}
        error={save.error instanceof Error ? save.error.message : null}
        submitLabel="Save"
        profileEditable
        rolesEditable={false}
        passwordRequired
        onChange={setDraft}
        onRoles={() => undefined}
        onSubmit={() => save.mutate()}
        onCancel={() => onNavigate("/admin/users")}
      />
    </Stack>
  );
}
