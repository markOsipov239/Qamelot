import { Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { canAdminProject, projectRoles, type Project, type ProjectRole } from "@qamelot/contracts";

import type { AppUser } from "../user/user";

export type RoleDraft = {
  globalAdmin: boolean;
  projects: Record<number, ProjectRole | "">;
};

export function emptyRoleDraft(): RoleDraft {
  return { globalAdmin: false, projects: {} };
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
  const visible = projects.filter((project) => canAdminProject(user.access, project.id) || value.projects[project.id]);

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Roles</Typography>
      {superadmin ? <Typography>Superadmin</Typography> : null}
      {showGlobalAdmin && user.access.globalAdmin && !superadmin ? (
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
      ) : value.globalAdmin && !superadmin ? (
        <Typography>Global admin</Typography>
      ) : null}
      {visible.map((project) => {
        const editable = !disabled && canAdminProject(user.access, project.id);
        return (
          <TextField
            key={project.id}
            select
            label={project.name}
            value={value.projects[project.id] ?? ""}
            disabled={!editable}
            onChange={(event) =>
              onChange({
                ...value,
                projects: { ...value.projects, [project.id]: event.target.value as ProjectRole | "" },
              })
            }
          >
            <MenuItem value="">No role</MenuItem>
            {projectRoles.map((role) => (
              <MenuItem key={role} value={role}>
                {role}
              </MenuItem>
            ))}
          </TextField>
        );
      })}
    </Stack>
  );
}
