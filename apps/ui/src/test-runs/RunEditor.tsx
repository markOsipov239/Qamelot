import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  LinearProgress, MenuItem, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import {
  testRunCaseLimit, testRunNameLimit, testRunTextLimit,
  type TestcaseIndexItem, type TestcaseSection, type TestRunDetail,
} from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { useMemo, useState } from "react";

import { DataError } from "../DataError";
import { fetchCaseIndex, fetchSections } from "../testcases/caseApi";
import { createTestRun, updateTestRun } from "./api";

function sectionPaths(sections: TestcaseSection[]) {
  const index = new Map(sections.map((section) => [section.id, section]));
  return sections.map((section) => {
    const ids = new Set<string>();
    const names: string[] = [];
    let item: TestcaseSection | undefined = section;
    while (item && !ids.has(item.id)) {
      names.unshift(item.name);
      ids.add(item.id);
      item = item.parentId ? index.get(item.parentId) : undefined;
    }
    return { id: section.id, path: names.join(" / "), ids };
  }).sort((a, b) => a.path.localeCompare(b.path));
}

export function RunEditor({ projectId, run, initialCase, onClose, onSaved }: {
  projectId: number;
  run?: TestRunDetail;
  initialCase?: string | null;
  onClose: () => void;
  onSaved: (run: TestRunDetail) => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(run?.name ?? "");
  const [description, setDescription] = useState(run?.description ?? "");
  const [selected, setSelected] = useState(() => new Set(run?.items.map((item) => item.testcase.id) ?? (initialCase ? [initialCase] : [])));
  const [sectionId, setSectionId] = useState("all");
  const [term, setTerm] = useState("");
  const [onlySelected, setOnlySelected] = useState(false);
  const [limit, setLimit] = useState(100);

  const cases = useQuery({
    queryKey: ["testcases", projectId, "index"], queryFn: () => fetchCaseIndex(projectId), retry: false,
  });
  const sections = useQuery({
    queryKey: ["testcase-sections", projectId], queryFn: () => fetchSections(projectId), retry: false,
  });
  const paths = useMemo(() => sectionPaths(sections.data ?? []), [sections.data]);
  const locked = useMemo(() => new Set(run?.items.filter((item) => item.history.length).map((item) => item.testcase.id)), [run]);
  const all = useMemo(() => {
    // A snapshot remains in a run even when its original case was removed from the library.
    const map = new Map<string, TestcaseIndexItem>();
    for (const item of run?.items ?? []) map.set(item.testcase.id, item.testcase);
    for (const item of cases.data ?? []) map.set(item.id, item);
    return map;
  }, [cases.data, run]);
  const visible = useMemo(() => {
    const allowed = new Set(paths.filter((path) => path.ids.has(sectionId)).map((path) => path.id));
    const q = term.trim().toLowerCase();
    return Array.from(all.values()).filter((item) => {
      if (onlySelected && !selected.has(item.id)) return false;
      if (sectionId === "none" && item.sectionId) return false;
      if (sectionId !== "all" && sectionId !== "none" && !allowed.has(item.sectionId ?? "")) return false;
      return !q || [item.caseKey, item.title, item.team, ...item.tags].some((text) => text.toLowerCase().includes(q));
    });
  }, [paths, all, term, sectionId, selected, onlySelected]);

  const save = useMutation({
    mutationFn: () => {
      const input = { name: name.trim(), description: description.trim(), caseIds: [...selected].filter((id) => all.has(id)) };
      return run ? updateTestRun(projectId, run.id, input) : createTestRun(projectId, input);
    },
    onSuccess: (data) => {
      client.setQueryData(["test-runs", projectId, data.id], data);
      void client.invalidateQueries({ queryKey: ["test-runs", projectId], exact: true });
      void client.invalidateQueries({ queryKey: ["testruns", projectId] });
      onSaved(data);
    },
  });
  const selectedCount = selected.size - (initialCase && selected.has(initialCase) && !all.has(initialCase) ? 1 : 0);
  const editable = visible.filter((item) => !locked.has(item.id));
  const selectedVisible = editable.filter((item) => selected.has(item.id)).length;

  function choose(items: TestcaseIndexItem[], include: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const item of items) {
        if (include) next.add(item.id);
        else next.delete(item.id);
      }
      return next;
    });
  }

  return (
    <Dialog open fullWidth maxWidth="md" onClose={save.isPending ? undefined : onClose}>
      <DialogTitle>{run ? "Edit test run" : "New test run"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <TextField autoFocus size="small" required label="Name" value={name} onChange={(e) => setName(e.target.value)}
            slotProps={{ htmlInput: { maxLength: testRunNameLimit } }} />
          <TextField size="small" multiline minRows={2} maxRows={6} label="Description" value={description}
            onChange={(e) => setDescription(e.target.value)} slotProps={{ htmlInput: { maxLength: testRunTextLimit } }} />
          <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1.5}>
            <TextField size="small" label="Find test cases" placeholder="Key, title, team or tag" value={term}
              onChange={(e) => { setTerm(e.target.value); setLimit(100); }} sx={{ flex: "1 1 200px" }} />
            <TextField size="small" select label="Section" sx={{ flex: "1 1 200px", minWidth: 0 }}
              value={sectionId} onChange={(e) => { setSectionId(e.target.value); setLimit(100); }}>
              <MenuItem value="all">All sections</MenuItem>
              <MenuItem value="none">Unassigned</MenuItem>
              {paths.map((path) => <MenuItem key={path.id} value={path.id}>{path.path}</MenuItem>)}
            </TextField>
            <FormControlLabel label="Selected only" sx={{ mr: 0 }} control={
              <Checkbox size="small" checked={onlySelected} onChange={(e) => setOnlySelected(e.target.checked)} />
            } />
          </Stack>
          {(cases.isLoading || sections.isLoading) && <LinearProgress />}
          {cases.error && <DataError message={cases.error.message} />}
          {sections.error && <DataError message={sections.error.message} />}
          {initialCase && cases.data && !all.has(initialCase) && <Alert severity="warning">The requested case is no longer available.</Alert>}
          {cases.data && (
            <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 1, borderBottom: 1, borderColor: "divider" }}>
                <FormControlLabel label={`Select matching (${visible.length})`} sx={{ m: 0 }} control={
                  <Checkbox size="small" disabled={!editable.length} checked={editable.length > 0 && selectedVisible === editable.length}
                    indeterminate={selectedVisible > 0 && selectedVisible < editable.length}
                    onChange={(_, include) => choose(editable, include)} />
                } />
                <Button size="small" disabled={selectedCount <= locked.size}
                  onClick={() => setSelected(new Set(locked))}>Clear selection</Button>
              </Stack>
              <Box key={term + sectionId + onlySelected} sx={{ maxHeight: "38vh", overflowY: "auto", px: 1 }}>
                {!visible.length && <Typography sx={{ p: 2 }} color="text.secondary">
                  {all.size ? "No matching cases." : "Create test cases in the library before planning a run."}
                </Typography>}
                {visible.slice(0, limit).map((item) => (
                  <Stack key={item.id} direction="row" component="label" alignItems="center"
                    sx={{ cursor: locked.has(item.id) ? "default" : "pointer", "&:hover": { bgcolor: "action.hover" } }}>
                    <Checkbox size="small" disabled={locked.has(item.id)} checked={selected.has(item.id)}
                      onChange={(_, include) => choose([item], include)} />
                    <Typography variant="body2" sx={{ flex: 1, overflowWrap: "anywhere" }}>
                      <Box component="span" sx={{ color: "text.secondary", mr: 1 }}>{item.caseKey}</Box>{item.title}
                    </Typography>
                    {locked.has(item.id) && <Tooltip title="Cases with results must stay in the run"><LockKeyhole size={15} /></Tooltip>}
                  </Stack>
                ))}
                {limit < visible.length && <Button onClick={() => setLimit(limit + 100)}>Show more cases</Button>}
              </Box>
            </Box>
          )}
          {selectedCount > testRunCaseLimit && <DataError message={`Select up to ${testRunCaseLimit} cases.`} />}
          {save.error && <DataError message={save.error.message} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mr: "auto" }}>{selectedCount} selected</Typography>
        <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="contained" onClick={() => save.mutate()}
          disabled={save.isPending || !name.trim() || !selectedCount || selectedCount > testRunCaseLimit || !cases.data}>
          {run ? "Save" : "Create run"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
