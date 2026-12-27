import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  IconButton, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import {
  testcaseStatuses, testcaseWriteSchema, type Testcase, type TestcaseSection, type TestcaseSectionWrite, type TestcaseWrite,
  type TestcaseStep,
} from "@qamelot/contracts";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

import { sectionChoices } from "./caseTree";
import { TestcaseStatusChip } from "./TestcaseStatus";

type DialogProps = {
  sections: Map<string, TestcaseSection>;
  initialSection: string | null;
  pending: boolean;
  error?: string;
  onClose: () => void;
};

function SectionSelect({ sections, exclude, value, onChange }: {
  sections: Map<string, TestcaseSection>;
  exclude?: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const choices = useMemo(() => sectionChoices(sections, exclude), [sections, exclude]);
  return (
    <TextField select size="small" fullWidth label="Parent section" value={value ?? "root"}
      onChange={(event) => onChange(event.target.value === "root" ? null : event.target.value)}>
      <MenuItem value="root">Top level</MenuItem>
      {choices.map((choice) => <MenuItem key={choice.id} value={choice.id}>{choice.name}</MenuItem>)}
    </TextField>
  );
}

export function SectionEditor({ item, initialSection, sections, pending, error, onClose, onSave }: DialogProps & {
  item?: TestcaseSection;
  onSave: (draft: TestcaseSectionWrite) => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [parentId, setParent] = useState(item ? item.parentId : initialSection);
  return (
    <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : onClose}>
      <Box component="form" onSubmit={(event) => { event.preventDefault(); if (name.trim() && !pending) onSave({
        name: name.trim(), parentId, caseKeyPrefix: item?.caseKeyPrefix ?? null,
      }); }}>
        <DialogTitle>{item ? "Edit section" : "New section"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField size="small" required autoFocus label="Section name" value={name} onChange={(event) => setName(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }} />
            <SectionSelect sections={sections} value={parentId} exclude={item?.id} onChange={setParent} />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending || !name.trim()}>{item ? "Save" : "Create section"}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function countSteps(steps: TestcaseStep[]): number {
  return steps.reduce((total, step) => total + 1 + countSteps(step.steps), 0);
}

function StepList({ steps, prefix = "", onChange }: {
  steps: TestcaseStep[];
  prefix?: string;
  onChange: (steps: TestcaseStep[]) => void;
}) {
  const patch = (index: number, update: Partial<TestcaseStep>) =>
    onChange(steps.map((step, i) => i === index ? { ...step, ...update } : step));
  const move = (from: number, to: number) => {
    const next = steps.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <Stack spacing={1.25}>
      {steps.map((step, i) => {
        const number = prefix ? `${prefix}.${i + 1}` : `${i + 1}`;
        return (
          <Stack key={number} spacing={1.25} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.25 }}>
            <Stack direction="row" alignItems="center">
              <Typography variant="body2" fontWeight={600} sx={{ mr: "auto" }}>{number}</Typography>
              <IconButton aria-label={`Move step ${number} up`} size="small" disabled={!i} onClick={() => move(i, i - 1)}><ArrowUp size={16} /></IconButton>
              <IconButton aria-label={`Move step ${number} down`} size="small" disabled={i === steps.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={16} /></IconButton>
              <IconButton aria-label={`Remove step ${number}`} size="small" onClick={() => onChange(steps.filter((_, n) => n !== i))}><X size={16} /></IconButton>
            </Stack>
            <TextField fullWidth required multiline size="small" minRows={2} label="Action" value={step.action}
              onChange={(event) => patch(i, { action: event.target.value })} />
            {step.expected !== undefined && <Stack direction="row" spacing={0.5} alignItems="flex-start">
              <TextField fullWidth multiline size="small" minRows={2} label="Expected result" value={step.expected ?? ""}
                onChange={(event) => patch(i, { expected: event.target.value })} />
              <IconButton aria-label={`Remove expectation for step ${number}`} size="small" onClick={() => patch(i, { expected: undefined })}>
                <X size={16} />
              </IconButton>
            </Stack>}
            <Box sx={{ ml: { xs: 0, sm: 2 }, pl: { xs: 0, sm: 1.5 }, borderLeft: { xs: 0, sm: 1 }, borderColor: "divider" }}>
              <StepList steps={step.steps} prefix={number} onChange={(children) => patch(i, { steps: children })} />
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <Button size="small" startIcon={<Plus size={15} />}
                  onClick={() => patch(i, { steps: [...step.steps, { action: "", steps: [] }] })}>Add substep</Button>
                {step.expected === undefined && <Button size="small" startIcon={<Plus size={15} />}
                  onClick={() => patch(i, { expected: null })}>Add expectation</Button>}
              </Stack>
            </Box>
          </Stack>
        );
      })}
      {!prefix && <Button sx={{ alignSelf: "start" }} size="small" startIcon={<Plus size={16} />}
        onClick={() => onChange([...steps, { action: "", steps: [] }])}>Add step</Button>}
    </Stack>
  );
}

function StepEditor({ steps, onChange }: { steps: TestcaseStep[]; onChange: (steps: TestcaseStep[]) => void }) {
  return <Stack spacing={1.25}>
    <Typography variant="subtitle2">Steps · {countSteps(steps)}</Typography>
    {!steps.length && <Typography variant="body2" color="text.secondary">No steps defined.</Typography>}
    <StepList steps={steps} onChange={onChange} />
  </Stack>;
}

export function CaseEditor({ item, initialSection, sections, pending, error, onClose, onSave, inline = false }: DialogProps & {
  item?: Testcase;
  inline?: boolean;
  onSave: (draft: TestcaseWrite) => void;
}) {
  const [draft, setDraft] = useState<TestcaseWrite>(() => item ?? {
    caseKey: "", title: "", description: "", team: "", source: "qamelot", externalUrl: "", externalId: "",
    automationStatus: "manual", status: "draft", automatedTestName: "", preconditions: "", tags: [], steps: [], customFields: {}, sectionId: initialSection,
  });
  const [tags, setTags] = useState(draft.tags.join(", "));
  const [issue, setIssue] = useState("");
  const patch = (update: Partial<TestcaseWrite>) => { setDraft((current) => ({ ...current, ...update })); setIssue(""); };
  const submit = () => {
    const parsed = testcaseWriteSchema.safeParse({ ...draft, tags: [...new Set(tags.split(",").map((tag) => tag.trim()).filter(Boolean))] });
    if (!parsed.success) {
      const problem = parsed.error.issues[0];
      setIssue(`${problem.path.join(" / ")} — ${problem.message}`);
      return;
    }
    if (parsed.data.externalUrl && !/^https?:\/\//i.test(parsed.data.externalUrl)) {
      setIssue("External link must start with http:// or https://");
      return;
    }
    onSave(parsed.data);
  };
  const fields = <Stack spacing={2} sx={{ py: inline ? 0 : 1 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField size="small" label="Key" autoFocus required value={draft.caseKey} onChange={(e) => patch({ caseKey: e.target.value })}
              sx={{ width: { sm: 180 }, flexShrink: 0 }} slotProps={{ htmlInput: { maxLength: 200 } }} />
            <TextField size="small" label="Title" fullWidth required value={draft.title} onChange={(e) => patch({ title: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 500 } }} />
          </Stack>
          <SectionSelect sections={sections} value={draft.sectionId} onChange={(sectionId) => patch({ sectionId })} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField fullWidth size="small" label="Team" value={draft.team} onChange={(e) => patch({ team: e.target.value })} />
            <TextField fullWidth size="small" label="Tags" placeholder="smoke, regression" value={tags} onChange={(e) => setTags(e.target.value)} />
          </Stack>
          <TextField size="small" label="Description" multiline minRows={2} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
          <TextField size="small" label="Preconditions" multiline minRows={2} value={draft.preconditions} onChange={(e) => patch({ preconditions: e.target.value })} />
          <StepEditor steps={draft.steps} onChange={(steps) => patch({ steps })} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField select size="small" label="Automation status" value={draft.automationStatus}
              onChange={(e) => patch({ automationStatus: e.target.value as TestcaseWrite["automationStatus"] })} sx={{ minWidth: 170 }}>
              <MenuItem value="manual">Manual</MenuItem>
              <MenuItem value="automated">Automated</MenuItem>
            </TextField>
            <TextField select size="small" label="Status" value={draft.status}
              onChange={(e) => patch({ status: e.target.value as TestcaseWrite["status"] })} sx={{ minWidth: 170 }}>
              {testcaseStatuses.map((status) => <MenuItem key={status} value={status}>
                <TestcaseStatusChip status={status} />
              </MenuItem>)}
            </TextField>
            <FormControlLabel sx={{ flexShrink: 0 }} label="External source" control={
              <Checkbox checked={draft.source === "external"} onChange={(_, checked) => patch({ source: checked ? "external" : "qamelot" })} />
            } />
          </Stack>
          <TextField size="small" label="Linked automated test" value={draft.automatedTestName}
            onChange={(e) => patch({ automatedTestName: e.target.value })} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField size="small" label="External ID" value={draft.externalId} onChange={(e) => patch({ externalId: e.target.value })} />
            <TextField fullWidth size="small" type="url" label="External link" value={draft.externalUrl} onChange={(e) => patch({ externalUrl: e.target.value })} />
          </Stack>
        </Stack>
  const formActions = <>
    {(issue || error) && <Alert severity="error">{issue || error}</Alert>}
    <Stack direction="row" justifyContent="flex-end" spacing={1}>
      <Button onClick={onClose} disabled={pending}>Cancel</Button>
      <Button type="submit" variant="contained" disabled={pending || !draft.caseKey.trim() || !draft.title.trim()}>
        {item ? "Save changes" : "Create case"}
      </Button>
    </Stack>
  </>;
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!pending) submit(); };
  if (inline) return <Stack component="form" spacing={2} onSubmit={handleSubmit}>{fields}{formActions}</Stack>;
  return <Dialog open fullWidth maxWidth="md" onClose={pending ? undefined : onClose}>
    <Box component="form" onSubmit={handleSubmit}>
      <DialogTitle>{item ? "Edit test case" : "New test case"}</DialogTitle>
      <DialogContent dividers>{fields}</DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>{formActions}</DialogActions>
    </Box>
  </Dialog>;
}
