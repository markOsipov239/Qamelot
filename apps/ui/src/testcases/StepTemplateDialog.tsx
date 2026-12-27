import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, List, ListItemButton,
  ListItemText, Menu, MenuItem, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import { ChevronRight, CornerDownRight, Link2, Plus, Search, Trash2, Triangle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { TestcaseStep, TestcaseStepTemplate } from "@qamelot/contracts";
import { InlineMarkdown, type MarkdownEditorCoordinator } from "./MarkdownField";

export type StepTemplateDialogRequest =
  | { kind: "save"; path: number[]; step: TestcaseStep; number: string }
  | { kind: "edit"; template: TestcaseStepTemplate; number: string }
  | { kind: "insert"; path: number[] };

export function StepTemplateDialog({ request, templates, loading, onClose, onSave, onSelect }: {
  request: StepTemplateDialogRequest | null;
  templates: TestcaseStepTemplate[];
  loading: boolean;
  onClose: () => void;
  onSave: (name: string, step: TestcaseStep, templateId?: string) => Promise<void>;
  onSelect: (template: TestcaseStepTemplate) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [draft, setDraft] = useState<TestcaseStep | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const activeMarkdownEditorRef = useRef<{ id: string; commit: () => Promise<boolean> } | null>(null);
  const markdownSwitchingRef = useRef(false);
  const requestMarkdownEdit = async (id: string, commit: () => Promise<boolean>) => {
    if (markdownSwitchingRef.current) return false;
    markdownSwitchingRef.current = true;
    try {
      const active = activeMarkdownEditorRef.current;
      if (active && active.id !== id && !await active.commit()) return false;
      activeMarkdownEditorRef.current = { id, commit };
      return true;
    } finally {
      markdownSwitchingRef.current = false;
    }
  };
  const markdownEditor: MarkdownEditorCoordinator = {
    request: requestMarkdownEdit,
    register: (id, commit) => {
      if (!activeMarkdownEditorRef.current || activeMarkdownEditorRef.current.id === id) activeMarkdownEditorRef.current = { id, commit };
    },
    finish: (id) => {
      if (activeMarkdownEditorRef.current?.id === id) activeMarkdownEditorRef.current = null;
    },
  };
  useEffect(() => {
    setName(request?.kind === "edit" ? request.template.name : "");
    setDraft(request?.kind === "save" ? cloneStep(request.step) : request?.kind === "edit" ? cloneStep(request.template.step) : null);
    setSearch("");
    setBusy(false);
    setIssue("");
  }, [request]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return templates.filter((template) => !query || template.name.toLocaleLowerCase().includes(query));
  }, [search, templates]);
  const save = async () => {
    if (!request || (request.kind !== "save" && request.kind !== "edit") || !draft || !name.trim() || !validStep(draft)) return;
    setBusy(true);
    setIssue("");
    try {
      await onSave(name.trim(), cloneStep(draft), request.kind === "edit" ? request.template.id : undefined);
      onClose();
    } catch (error) {
      setIssue(error instanceof Error ? error.message : "Could not save step template");
    } finally {
      setBusy(false);
    }
  };
  const select = async (template: TestcaseStepTemplate) => {
    setBusy(true);
    setIssue("");
    try {
      await onSelect(template);
      onClose();
    } catch (error) {
      setIssue(error instanceof Error ? error.message : "Could not insert template step");
    } finally {
      setBusy(false);
    }
  };

  const editing = request?.kind === "save" || request?.kind === "edit";
  const title = request?.kind === "edit" ? "Edit step template" : request?.kind === "save" ? "Save as template step" : "Add template step";
  return <Dialog open={request !== null} fullWidth maxWidth={request?.kind === "insert" ? "sm" : "md"} onClose={busy ? undefined : onClose}>
    <DialogTitle>{title}</DialogTitle>
    {editing && draft && <>
      <DialogContent dividers>
        <Stack spacing={2}>
          {issue && <Alert severity="error">{issue}</Alert>}
          <TextField autoFocus required size="small" label="Template name" value={name} onChange={(event) => setName(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }} />
          <StepTemplateNode number={request.number} step={draft} depth={request.number.split(".").length - 1}
            templateName={request.kind === "edit" ? name : undefined} coordinator={markdownEditor} onChange={setDraft} root />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={() => { void save(); }} disabled={busy || !name.trim() || !validStep(draft)}>
          {request.kind === "edit" ? "Save template" : "Save and link"}
        </Button>
      </DialogActions>
    </>}
    {request?.kind === "insert" && <>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {issue && <Alert severity="error">{issue}</Alert>}
          <TextField autoFocus size="small" label="Search templates" value={search} onChange={(event) => setSearch(event.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />
          <List dense disablePadding sx={{ maxHeight: 420, overflow: "auto" }}>
            {filtered.map((template) => <ListItemButton key={template.id} disabled={busy} onClick={() => { void select(template); }}>
              <ListItemText primary={template.name} secondary={template.step.action} />
              <ChevronRight size={16} />
            </ListItemButton>)}
            {!loading && filtered.length === 0 && <Typography sx={{ px: 1.5, py: 2 }} variant="body2" color="text.secondary">
              {templates.length ? "No matching templates." : "No step templates in this project yet."}
            </Typography>}
            {loading && <Typography sx={{ px: 1.5, py: 2 }} variant="body2" color="text.secondary">Loading templates…</Typography>}
          </List>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose} disabled={busy}>Cancel</Button></DialogActions>
    </>}
  </Dialog>;
}

function StepTemplateNode({ number, step, depth, templateName, coordinator, onChange, onRemove, root = false }: {
  number: string;
  step: TestcaseStep;
  depth: number;
  templateName?: string;
  coordinator: MarkdownEditorCoordinator;
  onChange: (step: TestcaseStep) => void;
  onRemove?: () => void;
  root?: boolean;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const patch = (update: Partial<TestcaseStep>) => onChange({ ...step, ...update });
  const closeMenu = () => setAnchorEl(null);
  return <Stack spacing={0.75} sx={{ ml: depth ? 2.5 : 0, pl: depth ? 2 : 0, borderLeft: depth ? 1 : 0, borderColor: "divider" }}>
    <Stack className="step-row" direction="row" spacing={1.5} alignItems="flex-start">
      <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0, minWidth: "max-content", pt: 0.1, transform: "translateY(2px)",
        "&:hover .template-step-actions, &:focus-within .template-step-actions": { opacity: 1, pointerEvents: "auto" } }}>
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 12, height: 12,
          flexShrink: 0, color: "primary.main", mr: 0.5 }}>
          {templateName && <Tooltip title={`Part of template: ${templateName}`}>
            <Box component="span" sx={{ display: "inline-flex" }}><Link2 size={12} /></Box>
          </Tooltip>}
        </Box>
        <Typography variant="caption" color="primary" sx={{ fontWeight: 700, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{number}</Typography>
        <Tooltip title={`Step actions ${number}`}>
          <IconButton className="template-step-actions" size="small" aria-label={`Step actions ${number}`}
            onClick={(event) => setAnchorEl(event.currentTarget)}
            sx={{ width: 14, minWidth: 14, height: 14, p: 0, opacity: 0, pointerEvents: "none", "&:focus-visible": { opacity: 1, pointerEvents: "auto" } }}>
            <Triangle size={7} fill="currentColor" style={{ transform: "rotate(180deg)" }} />
          </IconButton>
        </Tooltip>
      </Box>
      <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
        <InlineMarkdown id={`template-step-${number}-action`} coordinator={coordinator} label={`Step ${number}`} value={step.action}
          editable onSave={(action) => patch({ action })} />
        {step.expected !== undefined && <Stack spacing={0.25} sx={{ minWidth: 0 }}>
          <Typography variant="caption" sx={{ fontWeight: 600, color: "success.light" }}>Expected</Typography>
          <InlineMarkdown id={`template-step-${number}-expected`} coordinator={coordinator} label={`Expected result for step ${number}`}
            value={step.expected ?? ""} editable onSave={(expected) => patch({ expected })} />
        </Stack>}
      </Stack>
    </Stack>
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={closeMenu}>
      <MenuItem sx={{ gap: 1 }} onClick={() => { closeMenu(); patch({ steps: [...step.steps, { action: "New step", steps: [] }] }); }}>
        <CornerDownRight size={16} />Add substep
      </MenuItem>
      {step.expected !== undefined
        ? <MenuItem sx={{ gap: 1 }} onClick={() => { closeMenu(); patch({ expected: undefined }); }}><Trash2 size={16} />Delete expectation</MenuItem>
        : <MenuItem sx={{ gap: 1 }} onClick={() => { closeMenu(); patch({ expected: null }); }}><Plus size={16} />Add expectation</MenuItem>}
      {!root && onRemove && <MenuItem divider sx={{ gap: 1 }} onClick={() => { closeMenu(); onRemove(); }}><Trash2 size={16} />Delete step</MenuItem>}
    </Menu>
    {step.steps.map((child, index) => <StepTemplateNode key={`${number}.${index + 1}`} number={`${number}.${index + 1}`} step={child}
      depth={depth + 1} templateName={templateName} coordinator={coordinator}
      onChange={(nextChild) => patch({ steps: step.steps.map((current, i) => i === index ? nextChild : current) })}
      onRemove={() => patch({ steps: step.steps.filter((_, i) => i !== index) })} />)}
  </Stack>;
}

function cloneStep(step: TestcaseStep): TestcaseStep {
  const { templateId: _templateId, ...content } = step;
  return { ...content, steps: content.steps.map(cloneStep) };
}

function validStep(step: TestcaseStep): boolean {
  return Boolean(step.action.trim()) && step.steps.every(validStep);
}
