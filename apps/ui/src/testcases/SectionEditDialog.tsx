import {
  Alert, Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  Stack, TextField, Typography,
} from "@mui/material";
import type { TestcaseSection } from "@qamelot/contracts";
import { useEffect, useState } from "react";

export type SectionMigrationTarget = { id: string | null; label: string };

export function SectionEditDialog({ open, section, rootName, rootPrefix, effectivePrefix, destinations, caseCount, sectionCount,
  editable, onSave, onDelete, onClose }: {
  open: boolean;
  section: TestcaseSection | null;
  rootName: string;
  rootPrefix: string | null;
  effectivePrefix: string;
  destinations: SectionMigrationTarget[];
  caseCount: number;
  sectionCount: number;
  editable: boolean;
  onSave: (draft: { name: string; prefix: string | null }) => Promise<void>;
  onDelete: (input: { destinationSectionId: string | null; deleteCases: boolean }) => Promise<void>;
  onClose: () => void;
}) {
  const isRoot = section === null;
  const currentName = section?.name ?? rootName;
  const currentPrefix = isRoot ? rootPrefix : section.caseKeyPrefix;
  const [name, setName] = useState(currentName);
  const [prefix, setPrefix] = useState(currentPrefix ?? "");
  const [destination, setDestination] = useState(section?.parentId ?? null);
  const [deleteCases, setDeleteCases] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setName(currentName);
    setPrefix(currentPrefix ?? "");
    setDestination(section?.parentId ?? null);
    setDeleteCases(false);
    setConfirmDelete(false);
    setError(undefined);
  }, [open, section?.id, currentName, currentPrefix]);

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await onSave({ name: name.trim(), prefix: prefix.trim() || null });
      onClose();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not save this section");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await onDelete({ destinationSectionId: destination, deleteCases });
      setConfirmDelete(false);
      onClose();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not delete this section");
      setConfirmDelete(false);
    } finally {
      setSaving(false);
    }
  };

  return <>
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isRoot ? "Edit root section" : "Edit section"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField autoFocus fullWidth label="Section name" value={name} disabled={!editable || saving} inputProps={{ maxLength: 200 }}
            onChange={(event) => setName(event.target.value)} />
          <TextField fullWidth label="Testcase ID prefix" value={prefix} disabled={!editable || saving} inputProps={{ maxLength: 6 }}
            onChange={(event) => setPrefix(event.target.value.toUpperCase().replace(/[^A-Z0-9._-]/g, "").slice(0, 6))}
            helperText={isRoot
              ? "Used for IDs generated in this project. If empty, Qamelot uses TC. Existing IDs do not change."
              : `Used for new IDs in this section and its descendants. Leave empty to inherit ${effectivePrefix}. Existing IDs do not change.`} />

          {!isRoot && <>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ flexShrink: 0 }}>Delete section</Typography>
              <Box sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
            </Stack>
            <Stack spacing={0.75}>
              <Typography variant="body2" color="text.secondary">
                This removes {sectionCount} {sectionCount === 1 ? "section" : "sections"}, including nested sections.
                {caseCount ? ` Its ${caseCount} testcases will move to the selected section unless you choose to delete them.` : " It contains no testcases."}
              </Typography>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} alignItems="flex-start" spacing={1}>
              <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                <Autocomplete options={destinations} size="small" autoHighlight
                  value={destinations.find((item) => item.id === destination) ?? destinations[0] ?? null}
                  getOptionLabel={(item) => item.label}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  onChange={(_, item) => setDestination(item?.id ?? null)}
                  disabled={!editable || saving || deleteCases || caseCount === 0}
                  renderInput={(params) => <TextField {...params} label="Move testcases to" />} />
                <Typography variant="caption" color="text.secondary">
                  {caseCount ? "All testcases in this section and nested sections move here." : "There are no testcases to move."}
                </Typography>
              </Stack>
              <Button color="error" variant="outlined" size="small" disabled={!editable || saving}
                onClick={() => setConfirmDelete(true)} sx={{ height: 40, flexShrink: 0 }}>Delete section</Button>
            </Stack>
            <FormControlLabel disabled={!editable || saving || caseCount === 0}
              control={<Checkbox checked={deleteCases} onChange={(event) => setDeleteCases(event.target.checked)} />}
              label={`Delete ${caseCount} testcases instead of moving them`} />
          </>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={() => { void save(); }} disabled={!editable || saving || !name.trim()} variant="contained">Save</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={confirmDelete} onClose={() => { if (!saving) setConfirmDelete(false); }} maxWidth="xs" fullWidth>
      <DialogTitle>Confirm section deletion</DialogTitle>
      <DialogContent>
        <Typography>
          Delete {sectionCount} {sectionCount === 1 ? "section" : "sections"} including “{currentName}”?
          {deleteCases
            ? ` ${caseCount} testcases will also be deleted.`
            : caseCount ? ` ${caseCount} testcases will be moved to ${destinations.find((item) => item.id === destination)?.label ?? rootName}.` : " There are no testcases to move."}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setConfirmDelete(false)} disabled={saving}>Cancel</Button>
        <Button color="error" variant="contained" onClick={() => { void remove(); }} disabled={!editable || saving}>Delete</Button>
      </DialogActions>
    </Dialog>
  </>;
}
