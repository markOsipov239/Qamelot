import { Box, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { canAdminProject, projectRoles, type Project, type ProjectRole, type UserRoles } from "@qamelot/contracts";

import type { AppUser } from "../user/user";
import { roleDescriptions, roleNames } from "./projectRoles";

export type RoleDraft = {
  globalAdmin: boolean;
  projects: Record<number, ProjectRole | "">;
};

export function emptyRoleDraft(): RoleDraft {
  return { globalAdmin: false, projects: {} };
}

export function directRoleDraft(roles: UserRoles): RoleDraft {
  const direct = roles.direct ?? roles;
  return roleDraftFrom(direct.globalAdmin, direct.projects);
}

export function roleDraftFrom(
  globalAdmin: boolean,
  projects: readonly { projectId: number; role: ProjectRole }[],
): RoleDraft {
  return {
    globalAdmin,
    projects: Object.fromEntries(projects.map((item) => [item.projectId, item.role])),
  };
}

export function rolesFromDraft(draft: RoleDraft): { projectId: number; role: ProjectRole }[] {
  return Object.entries(draft.projects)
    .filter((entry): entry is [string, ProjectRole] => entry[1] !== "")
    .map(([projectId, role]) => ({ projectId: Number(projectId), role }));
}

export function RoleFields({
  user,
  projects,
  value,
  superadmin = false,
  disabled = false,
  showGlobalAdmin = true,
  onChange,
}: {
  user: AppUser;
  projects: Project[];
  value: RoleDraft;
  superadmin?: boolean;
  disabled?: boolean;
  showGlobalAdmin?: boolean;
  onChange: (value: RoleDraft) => void;
}) {
  const visible = projects.filter((project) => (!disabled && canAdminProject(user.access, project.id)) || value.projects[project.id]);

  return (
    <Stack spacing={1}>
      {showGlobalAdmin ? <Typography variant="h6">{disabled ? "Effective access" : "Direct roles"}</Typography> : null}
      {superadmin ? <Typography>Superadmin</Typography> : null}
      {showGlobalAdmin && !disabled && user.access.globalAdmin && !superadmin ? (
        <FormControlLabel
          control={
            <Checkbox
              checked={value.globalAdmin}
              disabled={disabled || (value.globalAdmin && !user.access.superadmin)}
              onChange={(event) => onChange({ ...value, globalAdmin: event.target.checked })}
            />
          }
          label="Global admin"
        />
      ) : showGlobalAdmin && value.globalAdmin && !superadmin ? (
        <Typography>Global admin</Typography>
      ) : null}
      {disabled && !value.globalAdmin && !visible.length ? <Typography color="text.secondary">No project roles</Typography> : null}
      {visible.map((project) => {
        const editable = !disabled && canAdminProject(user.access, project.id);
        const role = value.projects[project.id];
        return (
          <Box
            key={project.id}
            sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(160px,35%)", alignItems: "center", gap: 1, py: 0.75, borderBottom: 1, borderColor: "divider" }}
          >
            <Stack>
              <Typography sx={{ overflowWrap: "anywhere" }}>{project.name}</Typography>
              {role && editable ? <Typography variant="caption" color="text.secondary">{roleDescriptions[role]}</Typography> : null}
            </Stack>
            {editable ? (
              <TextField
                select size="small" value={role ?? ""}
                slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": project.name + " role" } } }}
                onChange={(event) => onChange({
                  ...value, projects: { ...value.projects, [project.id]: event.target.value as ProjectRole | "" },
                })}
              >
                <MenuItem value="">No role</MenuItem>
                {projectRoles.map((key) => <MenuItem key={key} value={key}>{roleNames[key]}</MenuItem>)}
              </TextField>
            ) : <Typography color="text.secondary">{value.globalAdmin ? (superadmin ? "Superadmin" : "Global admin") : role && roleNames[role]}</Typography>}
          </Box>
        );
      })}
    </Stack>
  );
}
