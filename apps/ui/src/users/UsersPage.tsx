import { Box, Button, Stack, Typography } from "@mui/material";
import { canManageGroup } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { fetchGroups, fetchUsers } from "../api";
import { DataError } from "../DataError";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";

export function UsersPage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const users = useQuery({ queryKey: ["users"], queryFn: fetchUsers, retry: false });
  const groups = useQuery({ queryKey: ["groups"], queryFn: fetchGroups, retry: false });

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Users
      </Typography>
      {users.error ? <DataError message={users.error.message} /> : null}
      {users.data?.map((item) => (
        <Box
          key={item.id}
          onClick={() => onNavigate(`/admin/users/${item.id}`)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 1,
            py: 0.75,
            borderRadius: 1,
            cursor: "pointer",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <ProjectAvatar name={item.displayName} avatar={item.avatar} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography>{item.displayName}</Typography>
            <Typography color="text.secondary">{item.username}</Typography>
          </Box>
          <Typography color="text.secondary" sx={{ textAlign: "right" }}>
            {item.roleScope}
          </Typography>
        </Box>
      ))}
      {user.access.globalAdmin ? (
        <Button
          size="small"
          variant="contained"
          startIcon={<Plus size={16} aria-hidden />}
          onClick={() => onNavigate("/admin/users/new")}
          sx={{ alignSelf: "flex-start", mt: 2 }}
        >
          Add new user
        </Button>
      ) : null}
      <Typography variant="h5" component="h2" sx={{ mt: 2 }}>
        Groups
      </Typography>
      {groups.error ? <DataError message={groups.error.message} /> : null}
      {groups.data?.map((group) => (
        <Box
          key={group.id}
          onClick={() => onNavigate(`/admin/users/groups/${group.id}`)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 1,
            py: 0.75,
            borderRadius: 1,
            cursor: canManageGroup(user.access, group) ? "pointer" : "default",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography>{group.name}</Typography>
            <Typography color="text.secondary">
              {group.globalAdmin
                ? "Global admin"
                : group.projects.map((item) => `Project ${item.projectId} ${item.role}`).join(" · ") || "No roles"}
            </Typography>
          </Box>
        </Box>
      ))}
      <Button
        size="small"
        variant="contained"
        startIcon={<Plus size={16} aria-hidden />}
        onClick={() => onNavigate("/admin/users/groups/new")}
        sx={{ alignSelf: "flex-start", mt: 2 }}
      >
        Add new group
      </Button>
    </Stack>
  );
}
