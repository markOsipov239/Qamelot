import {
  Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem,
  Stack, TextField, Typography,
} from "@mui/material";
import { projectRoles, type ProjectAccess, type ProjectAccessWrite, type ProjectRole } from "@qamelot/contracts";
import { useState } from "react";

import { roleDescriptions, roleNames } from "../users/projectRoles";

type Candidate = Pick<ProjectAccessWrite, "kind" | "id"> & { label: string };

export function GrantAccessDialog({
  access, pending, error, onSubmit, onClose,
}: {
  access: ProjectAccess;
  pending: boolean;
  error?: string;
  onSubmit: (grant: ProjectAccessWrite) => void;
  onClose: () => void;
}) {
  const [target, setTarget] = useState<Candidate | null>(null);
  const [role, setRole] = useState<ProjectRole>("guest");
  const candidates: Candidate[] = [
    ...access.users.filter((person) => !person.role && !person.global).map((person) => ({
      id: person.id, kind: "user" as const, label: `${person.displayName} (@${person.username})`,
    })),
    ...access.groups.filter((group) => group.editable && !group.role && !group.global).map((group) => ({
      id: group.id, kind: "group" as const, label: group.name,
    })),
  ];
  return (
    <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : onClose}>
      <DialogTitle>Grant project access</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            options={candidates}
            groupBy={(option) => option.kind === "group" ? "Groups" : "People"}
            getOptionKey={(option) => option.kind + option.id}
            isOptionEqualToValue={(a, b) => a.id === b.id && a.kind === b.kind}
            noOptionsText="No available people or groups"
            value={target}
            onChange={(_, value) => setTarget(value)}
            renderInput={(params) => <TextField {...params} autoFocus label="Person or group" />}
          />
          <TextField select label="Project role" value={role} onChange={(event) => setRole(event.target.value as ProjectRole)}>
            {projectRoles.map((key) => <MenuItem key={key} value={key}>{roleNames[key]}</MenuItem>)}
          </TextField>
          <Typography variant="body2" color="text.secondary">{roleDescriptions[role]}</Typography>
          {target?.kind === "user" && access.users.find((item) => item.id === target.id)?.groups.length ? (
            <Alert severity="info">This user inherits access from a group. The direct role will apply only if group access ends.</Alert>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!target || pending}
          onClick={() => target && onSubmit({ id: target.id, kind: target.kind, role })}
        >
          Grant access
        </Button>
      </DialogActions>
    </Dialog>
  );
}
