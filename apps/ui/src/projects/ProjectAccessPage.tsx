import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, Link, MenuItem,
  Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Tooltip, Typography,
} from "@mui/material";
import {
  canAdminProject, projectRoles, type ProjectAccess, type ProjectAccessWrite, type ProjectRole,
} from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, UserRound, UsersRound } from "lucide-react";
import { useState } from "react";

import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import type { AppUser } from "../user/user";
import { roleDescriptions, roleNames } from "../users/projectRoles";
import { GrantAccessDialog } from "./GrantAccessDialog";
import { fetchProjectAccess, saveProjectAccess } from "./projectAccess";

type Props = { projectId: number; user: AppUser; onNavigate: (href: string) => void; embedded?: boolean };
type AccessRow = ProjectAccessWrite & {
  label: string;
  detail: string;
  effective: keyof typeof roleNames;
  sources: string[];
  editable: boolean;
};

function accessRows(access: ProjectAccess): AccessRow[] {
  const rows: AccessRow[] = [];
  for (const group of access.groups) {
    if (!group.role && !group.global) continue;
    rows.push({
      kind: "group", id: group.id, label: group.name,
      detail: `${group.members} member${group.members === 1 ? "" : "s"}`,
      role: group.role, effective: group.global ? "globalAdmin" : group.role!,
      sources: [group.global ? "Global" : "Group grant"], editable: group.editable && !group.global,
    });
  }
  for (const person of access.users) {
    if (!person.effective) continue;
    rows.push({
      kind: "user", id: person.id, label: person.displayName, detail: "@" + person.username,
      role: person.role, effective: person.effective, editable: !person.global,
      sources: [
        ...(person.global ? ["Global"] : []),
        ...person.groups.map((group) => `${group.name} (${roleNames[group.role]})`),
        ...(person.role ? ["Direct"] : []),
      ],
    });
  }
  return rows;
}

export function ProjectAccessPage(props: Props) {
  return canAdminProject(props.user.access, props.projectId)
    ? <ProjectAccess key={props.projectId} {...props} />
    : <DataError message="Only project admins can manage access." />;
}

function ProjectAccess({ projectId, user, onNavigate, embedded = false }: Props) {
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<AccessRow | null>(null);
  const access = useQuery({
    queryKey: ["project-access", projectId, user.id],
    queryFn: () => fetchProjectAccess(projectId),
    retry: false,
  });
  const save = useMutation({
    mutationFn: (patch: ProjectAccessWrite) => saveProjectAccess(projectId, patch),
    onSuccess: async () => {
      setAdding(false);
      setRemoving(null);
      setQuery("");
      await Promise.all(["me", "projects", "users", "groups", "group", "user-roles", "project-access"]
        .map((key) => client.invalidateQueries({ queryKey: [key] })));
    },
  });
  if (access.isPending) return <CircularProgress size={24} />;
  if (access.isError) return <DataError message={access.error.message} />;
  const rows = accessRows(access.data).filter((row) =>
    [row.label, row.detail, ...row.sources, roleNames[row.effective]].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Stack spacing={2} sx={{ width: "100%", maxWidth: embedded ? "100%" : 1120, minWidth: 0 }}>
      {!embedded && <Stack direction="row" spacing={1} alignItems="center">
        <Typography variant="h5" component="h1">Project access</Typography>
      </Stack>}
      <Stack spacing={0.25} sx={{ mb: 0.5 }}>
        {projectRoles.map((key) => <Typography key={key} variant="body2" color="text.secondary">
          <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>{roleNames[key]}</Box> — {roleDescriptions[key]}
        </Typography>)}
        <Typography variant="body2" color="text.secondary" sx={{ pt: 0.5 }}>
          Global access takes priority, followed by the highest group role, then the direct role.
        </Typography>
      </Stack>
      <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} justifyContent="space-between">
        <TextField
          placeholder="Search people, groups or roles" size="small" value={query} onChange={(event) => setQuery(event.target.value)}
          sx={{ width: { sm: 340 } }}
          slotProps={{
            htmlInput: { "aria-label": "Search access" },
            input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> },
          }}
        />
        <Button
          variant="contained" size="small" startIcon={<Plus size={16} />} disabled={save.isPending}
          onClick={() => { save.reset(); setAdding(true); }}
        >Grant access</Button>
      </Stack>
      {save.isError && !adding ? <Alert severity="error">{save.error.message}</Alert> : null}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Person or group</TableCell>
              <TableCell>Effective role</TableCell>
              <TableCell>Access through</TableCell>
              <TableCell colSpan={2}>Direct role</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const Icon = row.kind === "group" ? UsersRound : UserRound;
              const href = row.kind === "group" ? "/admin/users/groups/" + row.id : "/users/" + row.id;
              return (
                <TableRow hover key={row.kind + row.id}>
                  <TableCell sx={{ py: 1.25 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Icon size={18} style={{ flexShrink: 0 }} aria-hidden />
                      <Box>
                        <Link href={href} underline="hover" color="inherit" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}
                          onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey) { event.preventDefault(); onNavigate(href); } }}
                        >{row.label}</Link>
                        <Typography variant="body2" color="text.secondary">{row.detail}</Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip variant="outlined" size="small" label={roleNames[row.effective]}
                      color={row.effective === "globalAdmin" || row.effective === "superadmin" ? "secondary" : "default"} />
                  </TableCell>
                  <TableCell sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>{row.sources.join(" · ")}</TableCell>
                  <TableCell sx={{ width: 155 }}>
                    {row.editable ? (
                      <Select
                        size="small" fullWidth displayEmpty disabled={save.isPending} value={row.role ?? ""}
                        inputProps={{ "aria-label": row.label + " direct role" }}
                        onChange={(event) => save.mutate({ kind: row.kind, id: row.id, role: event.target.value as ProjectRole })}
                      >
                        <MenuItem value="" disabled>None</MenuItem>
                        {projectRoles.map((role) => <MenuItem value={role} key={role}>{roleNames[role]}</MenuItem>)}
                      </Select>
                    ) : row.role ? roleNames[row.role] : "—"}
                  </TableCell>
                  <TableCell padding="none" sx={{ width: 36 }}>
                    {row.editable && row.role ? (
                      <Tooltip title="Remove direct role">
                        <IconButton size="small" aria-label={"Remove direct role for " + row.label}
                          onClick={() => setRemoving(row)} disabled={save.isPending}>
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!rows.length ? <Typography sx={{ py: 3 }} textAlign="center" color="text.secondary">No matching people or groups</Typography> : null}
      </TableContainer>
      {adding ? (
        <GrantAccessDialog access={access.data} pending={save.isPending} error={save.error?.message}
          onClose={() => { setAdding(false); save.reset(); }} onSubmit={(patch) => save.mutate(patch)} />
      ) : null}
      {removing ? (
        <ConfirmDeleteDialog
          open title="Remove direct role" confirmLabel="Remove" pending={save.isPending}
          message={`Remove the project role for ${removing.label}? Other sources of access will remain.`}
          onCancel={() => setRemoving(null)}
          onConfirm={() => { save.mutate({ kind: removing.kind, id: removing.id, role: null }); setRemoving(null); }}
        />
      ) : null}
    </Stack>
  );
}
