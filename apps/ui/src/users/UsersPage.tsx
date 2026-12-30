import { Box, Button, Chip, Collapse, IconButton, InputAdornment, Pagination, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { canManageGroup, type DirectoryUser, type GroupRecord } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";

import { fetchGroups, fetchProjects, fetchUsers } from "../api";
import { DataError } from "../DataError";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { roleNames } from "./projectRoles";

type DisplayRole = { label: string; project: string; global?: boolean; empty?: boolean };
const pageSize = 10;

function includesSearch(value: string, search: string): boolean {
  return value.toLocaleLowerCase().includes(search);
}

function pageRange(page: number, total: number) {
  if (!total) return "0 results";
  const first = (page - 1) * pageSize + 1;
  return `${first}–${Math.min(page * pageSize, total)} of ${total}`;
}

function userRoles(item: DirectoryUser, projects: Map<number, string>): DisplayRole[] {
  const rows: DisplayRole[] = [];
  if (item.superadmin) rows.push({ label: roleNames.superadmin, project: "Global", global: true });
  else if (item.globalAdmin) rows.push({ label: roleNames.globalAdmin, project: "Global", global: true });
  for (const assignment of item.projectRoles ?? []) {
    rows.push({
      label: roleNames[assignment.role],
      project: projects.get(assignment.projectId) ?? `Project ${assignment.projectId}`,
    });
  }
  return rows.length ? rows : [{ label: "No roles", project: "—", empty: true }];
}

function groupRoles(group: GroupRecord, projects: Map<number, string>): DisplayRole[] {
  const rows: DisplayRole[] = [];
  if (group.globalAdmin) rows.push({ label: roleNames.globalAdmin, project: "Global", global: true });
  for (const assignment of group.projects) {
    rows.push({
      label: roleNames[assignment.role],
      project: projects.get(assignment.projectId) ?? `Project ${assignment.projectId}`,
    });
  }
  return rows.length ? rows : [{ label: "No roles", project: "—", empty: true }];
}

export function UsersPage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const users = useQuery({ queryKey: ["users"], queryFn: fetchUsers, retry: false });
  const groups = useQuery({ queryKey: ["groups"], queryFn: fetchGroups, retry: false });
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const projectNames = new Map((projectsQuery.data ?? []).map((project) => [project.id, project.name]));
  const [userSearch, setUserSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [groupPage, setGroupPage] = useState(1);
  const [hoveredUserId, setHoveredUserId] = useState<string | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const [usersExpanded, setUsersExpanded] = useState(true);
  const [groupsExpanded, setGroupsExpanded] = useState(true);

  const normalizedUserSearch = userSearch.trim().toLocaleLowerCase();
  const filteredUsers = [...(users.data ?? [])]
    .sort((left, right) => left.displayName.localeCompare(right.displayName) || left.username.localeCompare(right.username))
    .filter((item) => {
    if (!normalizedUserSearch) return true;
    return [item.displayName, item.username, ...userRoles(item, projectNames).flatMap((role) => [role.label, role.project])]
      .some((value) => includesSearch(value, normalizedUserSearch));
  });
  const userPageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const visibleUsers = filteredUsers.slice((userPage - 1) * pageSize, userPage * pageSize);

  const normalizedGroupSearch = groupSearch.trim().toLocaleLowerCase();
  const filteredGroups = [...(groups.data ?? [])]
    .sort((left, right) => left.name.localeCompare(right.name))
    .filter((group) => {
    if (!normalizedGroupSearch) return true;
    return [group.name, ...groupRoles(group, projectNames).flatMap((role) => [role.label, role.project])]
      .some((value) => includesSearch(value, normalizedGroupSearch));
  });
  const groupPageCount = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const visibleGroups = filteredGroups.slice((groupPage - 1) * pageSize, groupPage * pageSize);

  return (
    <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: `${headingGap}px` }}>
        <Stack direction="row" alignItems="center" spacing={0.25}>
          <Typography variant="h5" component="h1">Users</Typography>
          <IconButton size="small" aria-label={usersExpanded ? "Collapse users" : "Expand users"}
            onClick={() => setUsersExpanded((expanded) => !expanded)}>
            <ChevronRight size={18} aria-hidden style={{ transform: usersExpanded ? "rotate(90deg)" : "none", transition: "transform 120ms ease" }} />
          </IconButton>
        </Stack>
        {user.access.globalAdmin ? (
          <Button size="small" variant="contained" startIcon={<Plus size={16} aria-hidden />}
            onClick={() => onNavigate("/admin/users/new")}>Add new user</Button>
        ) : null}
      </Stack>
      <Collapse in={usersExpanded} unmountOnExit>
        <Stack spacing={2}>
          {users.error ? <DataError message={users.error.message} /> : null}
          <TextField
            size="small"
            value={userSearch}
            onChange={(event) => { setUserSearch(event.target.value); setUserPage(1); }}
            placeholder="Search users"
            aria-label="Search users"
            sx={{ maxWidth: 360 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden /></InputAdornment> }}
          />
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>User</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Project</TableCell>
                </TableRow>
              </TableHead>
              <TableBody onMouseLeave={() => setHoveredUserId(null)}>
                {visibleUsers.flatMap((item) => {
                  const rows = userRoles(item, projectNames);
                  return rows.map((role, index) => (
                    <TableRow hover key={`${item.id}-${index}`} onMouseEnter={() => setHoveredUserId(item.id)}
                      onClick={() => onNavigate(`/admin/users/${item.id}`)}
                      sx={{ cursor: "pointer", ...(hoveredUserId === item.id ? { bgcolor: "action.hover" } : {}) }}>
                      {index === 0 ? <TableCell rowSpan={rows.length} sx={{ minWidth: 260, verticalAlign: "middle", ...(hoveredUserId === item.id ? { bgcolor: "action.hover" } : {}) }}>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <ProjectAvatar name={item.displayName} avatar={item.avatar} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{item.displayName}</Typography>
                            <Typography variant="body2" color="text.secondary">@{item.username}</Typography>
                          </Box>
                        </Stack>
                      </TableCell> : null}
                      <TableCell>
                        {role.empty ? <Typography color="text.secondary">{role.label}</Typography> :
                          <Chip size="small" variant="outlined" label={role.label} color={role.global ? "secondary" : "default"} />}
                      </TableCell>
                      <TableCell sx={{ color: role.empty ? "text.secondary" : "text.primary" }}>{role.project}</TableCell>
                    </TableRow>
                  ));
                })}
              </TableBody>
            </Table>
            {filteredUsers.length === 0 ? <Typography sx={{ py: 3 }} textAlign="center" color="text.secondary">No users found</Typography> : null}
          </TableContainer>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ minHeight: 36 }}>
            <Typography variant="body2" color="text.secondary">{pageRange(userPage, filteredUsers.length)}</Typography>
            {userPageCount > 1 ? <Pagination size="small" count={userPageCount} page={userPage} onChange={(_, page) => setUserPage(page)} showFirstButton showLastButton /> : null}
          </Stack>
        </Stack>
      </Collapse>

      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 3 }}>
        <Stack direction="row" alignItems="center" spacing={0.25}>
          <Typography variant="h5" component="h2">Groups</Typography>
          <IconButton size="small" aria-label={groupsExpanded ? "Collapse groups" : "Expand groups"}
            onClick={() => setGroupsExpanded((expanded) => !expanded)}>
            <ChevronRight size={18} aria-hidden style={{ transform: groupsExpanded ? "rotate(90deg)" : "none", transition: "transform 120ms ease" }} />
          </IconButton>
        </Stack>
        <Button size="small" variant="contained" startIcon={<Plus size={16} aria-hidden />}
          onClick={() => onNavigate("/admin/users/groups/new")}>Add new group</Button>
      </Stack>
      <Collapse in={groupsExpanded} unmountOnExit>
        <Stack spacing={2}>
          {groups.error ? <DataError message={groups.error.message} /> : null}
          <TextField
            size="small"
            value={groupSearch}
            onChange={(event) => { setGroupSearch(event.target.value); setGroupPage(1); }}
            placeholder="Search groups"
            aria-label="Search groups"
            sx={{ maxWidth: 360 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search size={16} aria-hidden /></InputAdornment> }}
          />
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Group</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Project</TableCell>
                </TableRow>
              </TableHead>
              <TableBody onMouseLeave={() => setHoveredGroupId(null)}>
                {visibleGroups.flatMap((group) => {
                  const rows = groupRoles(group, projectNames);
                  return rows.map((role, index) => {
                    const editable = canManageGroup(user.access, group);
                    return (
                      <TableRow hover key={`${group.id}-${index}`} onMouseEnter={() => setHoveredGroupId(group.id)}
                        onClick={() => onNavigate(`/admin/users/groups/${group.id}`)}
                        sx={{ cursor: editable ? "pointer" : "default", ...(hoveredGroupId === group.id ? { bgcolor: "action.hover" } : {}) }}>
                        {index === 0 ? <TableCell rowSpan={rows.length} sx={{ minWidth: 260, verticalAlign: "middle", ...(hoveredGroupId === group.id ? { bgcolor: "action.hover" } : {}) }}>
                          <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{group.name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {group.memberIds.length} {group.memberIds.length === 1 ? "member" : "members"}
                          </Typography>
                        </TableCell> : null}
                        <TableCell>
                          {role.empty ? <Typography color="text.secondary">{role.label}</Typography> :
                            <Chip size="small" variant="outlined" label={role.label} color={role.global ? "secondary" : "default"} />}
                        </TableCell>
                        <TableCell sx={{ color: role.empty ? "text.secondary" : "text.primary" }}>{role.project}</TableCell>
                      </TableRow>
                    );
                  });
                })}
              </TableBody>
            </Table>
            {filteredGroups.length === 0 ? <Typography sx={{ py: 3 }} textAlign="center" color="text.secondary">No groups found</Typography> : null}
          </TableContainer>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ minHeight: 36 }}>
            <Typography variant="body2" color="text.secondary">{pageRange(groupPage, filteredGroups.length)}</Typography>
            {groupPageCount > 1 ? <Pagination size="small" count={groupPageCount} page={groupPage} onChange={(_, page) => setGroupPage(page)} showFirstButton showLastButton /> : null}
          </Stack>
        </Stack>
      </Collapse>
    </Stack>
  );
}
