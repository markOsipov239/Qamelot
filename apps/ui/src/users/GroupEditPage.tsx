import { Stack, Typography } from "@mui/material";
import { canManageGroup } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { deleteGroup, fetchGroup, fetchProjects, fetchUsers, saveGroup } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyGroup, groupDraftFrom, GroupForm, type GroupDraft } from "./GroupForm";
import { rolesFromDraft } from "./RoleFields";

export function GroupEditPage({
  user,
  groupId,
  onNavigate,
}: {
  user: AppUser;
  groupId: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const group = useQuery({ queryKey: ["group", groupId], queryFn: () => fetchGroup(groupId), retry: false });
  const users = useQuery({ queryKey: ["users"], queryFn: fetchUsers, retry: false });
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const [draft, setDraft] = useState<GroupDraft>(emptyGroup);

  useEffect(() => {
    if (group.data) {
      setDraft(
        groupDraftFrom({
          name: group.data.name,
          memberIds: group.data.memberIds,
          globalAdmin: group.data.globalAdmin,
          projects: group.data.projects,
        }),
      );
    }
  }, [group.data]);

  const save = useMutation({
    mutationFn: () =>
      saveGroup(groupId, {
        name: draft.name,
        memberIds: draft.memberIds,
        globalAdmin: draft.roles.globalAdmin,
        projects: rolesFromDraft(draft.roles),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      await queryClient.invalidateQueries({ queryKey: ["group", groupId] });
      onNavigate("/admin/users");
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteGroup(groupId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      onNavigate("/admin/users");
    },
  });

  const editable = group.data ? canManageGroup(user.access, group.data) : false;

  return (
      <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        {group.data?.name ?? "Group"}
      </Typography>
      {group.error ? <DataError message={group.error.message} /> : null}
      {group.data && !editable ? <Typography>This group is available to view only.</Typography> : null}
      {group.data && editable ? (
        <GroupForm
          user={user}
          users={users.data ?? []}
          projects={projects.data ?? []}
          value={draft}
          pending={save.isPending || remove.isPending}
          error={
            save.error instanceof Error
              ? save.error.message
              : remove.error instanceof Error
                ? remove.error.message
                : null
          }
          submitLabel="Save"
          onChange={setDraft}
          onSubmit={() => save.mutate()}
          onDelete={() => remove.mutate()}
        />
      ) : null}
    </Stack>
  );
}
