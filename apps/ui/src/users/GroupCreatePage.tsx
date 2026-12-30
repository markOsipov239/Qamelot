import { Stack, Typography } from "@mui/material";
import { canOpenAdmin } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { createGroup, fetchProjects, fetchUsers, saveGroup } from "../api";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyGroup, GroupForm } from "./GroupForm";
import { rolesFromDraft } from "./RoleFields";

export function GroupCreatePage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: fetchUsers, retry: false });
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const [draft, setDraft] = useState(emptyGroup);
  const save = useMutation({
    mutationFn: async () => {
      const created = await createGroup(draft.name);
      return saveGroup(created.id, {
        name: draft.name,
        memberIds: draft.memberIds,
        globalAdmin: draft.roles.globalAdmin,
        projects: rolesFromDraft(draft.roles),
      });
    },
    onSuccess: async (group) => {
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      onNavigate(`/admin/users/groups/${group.id}`);
    },
  });

  if (!canOpenAdmin(user.access)) {
    return <Typography>This page is available to a project admin.</Typography>;
  }

  return (
      <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        New group
      </Typography>
      <GroupForm
        user={user}
        users={users.data ?? []}
        projects={projects.data ?? []}
        value={draft}
        pending={save.isPending}
        error={save.error instanceof Error ? save.error.message : null}
        submitLabel="Save"
        onChange={setDraft}
        onSubmit={() => save.mutate()}
      />
    </Stack>
  );
}
