import { Autocomplete, Box, Button, ButtonBase, Checkbox, Chip, Divider, IconButton, Link, Menu, MenuItem, Stack, Switch, TextField, Tooltip, Typography, type TypographyProps } from "@mui/material";
import {
  formatTestrunDateTime,
  type Testcase,
  type TestcaseBaseOption,
  type TestcaseCustomField,
  type TestcaseCustomFieldValue,
  type TestcaseFieldSection,
  type TestcaseSection,
  type TestcaseStep,
  type TestcaseStepTemplate,
  type TestcaseStepTemplateWrite,
  type TestcaseWrite,
} from "@qamelot/contracts";
import {
  ArrowUpRight, ChevronDown, ChevronRight, CornerDownRight, ExternalLink, Folder, Link2, Pencil, Play, Plus, Save, Search, Trash2, Triangle,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";

import { useAlerts } from "../alerts/AlertProvider";
import { FieldOptionBadge } from "../components/FieldOptionControls";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import { sectionChoices, sectionPath } from "./caseTree";
import { TestcaseAutomationStatusChip, TestcaseStatusChip } from "./TestcaseStatus";
import { InlineMarkdown, type MarkdownEditorCoordinator } from "./MarkdownField";
import { StepTemplateDialog, type StepTemplateDialogRequest } from "./StepTemplateDialog";

function CustomChoiceField({ field, value, editable, saving = false, onSave }: {
  field: TestcaseCustomField;
  value: string | string[] | undefined;
  editable: boolean;
  saving?: boolean;
  onSave: (value: string | string[]) => Promise<void> | void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const selectedIds = field.type === "multiSelect" ? (Array.isArray(value) ? value : []) :
    typeof value === "string" && value ? [value] : [];
  const selected = field.options.filter((option) => selectedIds.includes(option.id));
  const filteredOptions = field.options.filter((option) => option.label.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  const closeMenu = () => { setAnchorEl(null); setFilter(""); };
  const choose = (optionId: string) => {
    if (saving) return;
    if (field.type === "multiSelect") {
      const next = selectedIds.includes(optionId) ? selectedIds.filter((id) => id !== optionId) : [...selectedIds, optionId];
      void onSave(next);
    } else {
      closeMenu();
      void onSave(optionId);
    }
  };
  return <>
    {field.type === "select" ? selected[0]
      ? <FieldOptionBadge option={selected[0]} chipProps={editable ? {
        deleteIcon: <ChevronDown size={14} />,
        onDelete: (event) => { if (!saving) setAnchorEl(event.currentTarget); },
        sx: { "& .MuiChip-deleteIcon": { color: "inherit", marginLeft: "4px", marginRight: "4px" } },
      } : undefined} />
      : editable
        ? <Chip size="small" variant="outlined" label="Choose value" deleteIcon={<ChevronDown size={14} />}
          onDelete={(event) => { if (!saving) setAnchorEl(event.currentTarget); }}
          sx={{ "& .MuiChip-deleteIcon": { marginLeft: "4px", marginRight: "4px" } }} />
        : <Typography variant="body2" color="text.secondary">—</Typography>
      : <Box component="button" type="button" onClick={(event) => editable && !saving && setAnchorEl(event.currentTarget)}
        sx={{ display: "inline-flex", flexWrap: "wrap", gap: 0.5, alignItems: "center", border: 0, p: 0, bgcolor: "transparent",
          cursor: editable ? "pointer" : "default", textAlign: "left" }}>
        {selected.length ? selected.map((option) => <FieldOptionBadge key={option.id} option={option} />)
          : <Typography variant="body2" color="text.secondary">{editable ? "Choose value" : "—"}</Typography>}
      </Box>}
    <FilterableChoiceMenu anchorEl={anchorEl} filter={filter} onFilterChange={setFilter} onClose={closeMenu} disabled={saving}
      hasMatches={filteredOptions.length > 0 || (field.type === "select" && selectedIds.length > 0)}>
      {field.type === "select" && selectedIds.length > 0 && <MenuItem disabled={saving} onClick={() => { closeMenu(); void onSave(""); }}>Clear</MenuItem>}
      {filteredOptions.map((option) => <MenuItem key={option.id} selected={selectedIds.includes(option.id)}
        disabled={saving} onClick={() => choose(option.id)}>
        {field.type === "multiSelect" && <Checkbox size="small" checked={selectedIds.includes(option.id)} />}
        <FieldOptionBadge option={option} />
      </MenuItem>)}
    </FilterableChoiceMenu>
  </>;
}

function FilterableChoiceMenu({ anchorEl, filter, onFilterChange, onClose, hasMatches, disabled = false, children }: {
  anchorEl: HTMLElement | null;
  filter: string;
  onFilterChange: (value: string) => void;
  onClose: () => void;
  hasMatches: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={onClose}
    slotProps={{
      paper: { sx: { minWidth: 240, maxWidth: 360 } },
      list: { sx: { "& .MuiMenuItem-root": { minHeight: 32, px: 1, py: 0.5, fontSize: "0.8125rem" } } },
    }}>
    <Box sx={{ p: 0.75, pb: 0.5 }} onKeyDown={(event) => event.stopPropagation()}>
      <TextField autoFocus fullWidth size="small" label="Filter values" value={filter}
        disabled={disabled}
        sx={{
          "& .MuiInputBase-root": { fontSize: "0.8125rem" },
          "& .MuiInputBase-input": { py: 0.5, px: 1 },
          "& .MuiInputLabel-root": { fontSize: "0.8125rem" },
        }}
        onChange={(event) => onFilterChange(event.target.value)} />
    </Box>
    <Divider />
    <Box sx={{ maxHeight: 280, overflowY: "auto", py: 0.5 }}>
      {hasMatches ? children : <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5 }}>No matching values.</Typography>}
    </Box>
  </Menu>;
}

function CustomFieldView({ field, value, editable, saving = false, onSave }: {
  field: TestcaseCustomField;
  value: TestcaseCustomFieldValue | undefined;
  editable: boolean;
  saving?: boolean;
  onSave: (value: TestcaseCustomFieldValue) => Promise<void> | void;
}) {
  if (field.type === "text" || field.type === "textArea") {
    const text = typeof value === "string" ? value : "";
    return <MetaField label={field.name} vertical={field.type === "textArea"}>
      <InlineText label={field.name} value={text} editable={editable} disabled={saving} multiline={field.type === "textArea"}
        onSave={(next) => onSave(next)} />
    </MetaField>;
  }
  if (field.type === "boolean") {
    return <MetaField label={field.name}>
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <Switch size="small" checked={value === true} disabled={!editable || saving}
          onChange={(_, checked) => { void onSave(checked); }} />
        <Typography variant="body2">{value === true ? "Yes" : "No"}</Typography>
      </Stack>
    </MetaField>;
  }
  const choiceValue = typeof value === "string" || Array.isArray(value) ? value : undefined;
  return <MetaField label={field.name}>
    <CustomChoiceField field={field} value={choiceValue} editable={editable} saving={saving} onSave={onSave} />
  </MetaField>;
}

function FieldSection({ id, title, open, onToggle, children }: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return <Box sx={{ borderBottom: 1, borderColor: "divider", paddingBottom: "16px" }}>
    <ButtonBase component="button" aria-expanded={open} onClick={onToggle}
      sx={{ display: "flex", width: "100%", justifyContent: "flex-start", gap: 1, py: 0.75, textAlign: "left" }}>
      <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
      <ChevronDown size={17} style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform 120ms" }} />
    </ButtonBase>
    {open && <Box id={`testcase-field-section-${id}`} sx={{ pt: 1.25 }}>{children}</Box>}
  </Box>;
}

function readFieldSectionOpenState(projectId: number): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(`qamelot:testcase-field-sections:${projectId}`);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"));
  } catch {
    return {};
  }
}

function totalSteps(steps: TestcaseStep[]): number {
  return steps.reduce((total, step) => total + 1 + totalSteps(step.steps ?? []), 0);
}

function updateStepAtPath(steps: TestcaseStep[], path: number[], update: (step: TestcaseStep) => TestcaseStep): TestcaseStep[] {
  if (!path.length) return steps;
  const [index, ...rest] = path;
  return steps.map((step, currentIndex) => currentIndex !== index ? step : rest.length
    ? { ...step, steps: updateStepAtPath(step.steps, rest, update) }
    : update(step));
}

function updateStepListAtPath(steps: TestcaseStep[], path: number[], update: (siblings: TestcaseStep[]) => TestcaseStep[]): TestcaseStep[] {
  if (!path.length) return update(steps);
  const [index, ...rest] = path;
  return steps.map((step, currentIndex) => currentIndex !== index ? step
    : { ...step, steps: updateStepListAtPath(step.steps, rest, update) });
}

function StepActionsMenu({ number, hasExpectation, templateId, disabled = false, onAddSubstep, onAddExpectation, onDeleteExpectation, onDeleteStep,
  onSaveAsTemplate, onAddTemplate, onEditTemplate, onUnlinkTemplate }: {
  number: string;
  hasExpectation: boolean;
  templateId?: string;
  disabled?: boolean;
  onAddSubstep: () => void;
  onAddExpectation: () => void;
  onDeleteExpectation: () => void;
  onDeleteStep: () => void;
  onSaveAsTemplate: () => void;
  onAddTemplate: () => void;
  onEditTemplate: () => void;
  onUnlinkTemplate: () => void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const close = () => setAnchorEl(null);
  return <>
    <Tooltip title={`Step actions ${number}`}>
      <IconButton className="step-actions-trigger" size="small" aria-label={`Step actions ${number}`}
        aria-disabled={disabled || undefined}
        onClick={(event) => { if (!disabled) setAnchorEl(event.currentTarget); }}
        sx={{ width: 14, minWidth: 14, height: 14, p: 0, opacity: 0, pointerEvents: "none", "&:focus-visible": { opacity: 1, pointerEvents: "auto" } }}>
        <Triangle size={7} fill="currentColor" strokeLinecap="butt" strokeLinejoin="miter"
          style={{ transform: "rotate(180deg)" }} />
      </IconButton>
    </Tooltip>
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={close}>
      {templateId ? <>
        <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onEditTemplate(); }}><Pencil size={16} />Edit step template</MenuItem>
        <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onUnlinkTemplate(); }}><Link2 size={16} />Unlink template</MenuItem>
      </> : <>
        <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onAddSubstep(); }}><CornerDownRight size={16} />Add substep</MenuItem>
        {hasExpectation
          ? <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onDeleteExpectation(); }}><Trash2 size={16} />Delete expectation</MenuItem>
          : <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onAddExpectation(); }}><Plus size={16} />Add expectation</MenuItem>}
        <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onSaveAsTemplate(); }}><Save size={16} />Save as template step</MenuItem>
        <MenuItem sx={{ gap: 1 }} onClick={() => { close(); onAddTemplate(); }}><Search size={16} />Add template step</MenuItem>
        <MenuItem divider sx={{ gap: 1 }} onClick={() => { close(); onDeleteStep(); }}><Trash2 size={16} />Delete step</MenuItem>
      </>}
    </Menu>
  </>;
}

type StepTemplateActions = {
  save: (path: number[], step: TestcaseStep, number: string) => void;
  edit: (templateId: string, number: string) => void;
  insert: (path: number[]) => void;
  unlink: (path: number[]) => void;
};

function renderStep(step: TestcaseStep, index: number, prefix: string, editable: boolean, saving: boolean,
  onChange: (update: (steps: TestcaseStep[]) => TestcaseStep[]) => Promise<void>, markdownEditor: MarkdownEditorCoordinator,
  path: number[], templateActions: StepTemplateActions, templateNames: ReadonlyMap<string, string>,
  inheritedTemplateId?: string, inheritedTemplateRootPath?: number[], inheritedTemplateRootNumber?: string): ReactElement {
  const number = prefix ? `${prefix}.${index + 1}` : `${index + 1}`;
  const templateId = step.templateId ?? inheritedTemplateId;
  const templateRootPath = step.templateId ? path : inheritedTemplateRootPath;
  const templateRootNumber = step.templateId ? number : inheritedTemplateRootNumber;
  const stepEditable = editable && !templateId;
  return <Stack key={number} spacing={0.75} sx={{ ml: prefix ? 2.5 : 0, pl: prefix ? 2 : 0, borderLeft: prefix ? 1 : 0, borderColor: "divider" }}>
    <Stack className="step-row" direction="row" spacing={1.5} alignItems="flex-start">
      <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0, minWidth: "max-content", pt: 0.1,
        transform: "translateY(2px)",
        "&:hover .step-actions-trigger, &:focus-within .step-actions-trigger": { opacity: 1, pointerEvents: "auto" } }}>
        <Typography variant="caption" color="primary" sx={{ fontWeight: 700, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{number}</Typography>
        {templateId && <Tooltip title={`Part of template: ${templateNames.get(templateId) ?? templateId}`}>
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", color: "primary.main", ml: 0.5 }}>
            <Link2 size={12} />
          </Box>
        </Tooltip>}
        {editable && <StepActionsMenu number={number} hasExpectation={step.expected !== undefined} disabled={saving}
          templateId={templateId}
          onAddSubstep={() => { void onChange((steps) => steps.map((current, i) => i === index
            ? { ...current, steps: [...current.steps, { action: "New step", steps: [] }] }
            : current)); }}
          onAddExpectation={() => { void onChange((steps) => steps.map((current, i) => i === index ? { ...current, expected: null } : current)); }}
          onDeleteExpectation={() => { void onChange((steps) => steps.map((current, i) => i === index ? { ...current, expected: undefined } : current)); }}
          onDeleteStep={() => { void onChange((steps) => steps.filter((_, i) => i !== index)); }}
          onSaveAsTemplate={() => templateActions.save(path, step, number)}
          onAddTemplate={() => templateActions.insert(path)}
          onEditTemplate={() => { if (templateId) templateActions.edit(templateId, templateRootNumber ?? number); }}
          onUnlinkTemplate={() => { if (templateRootPath) templateActions.unlink(templateRootPath); }} />}
      </Box>
      <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
        <InlineMarkdown id={`step-${number}-action`} coordinator={markdownEditor}
          label={`Step ${number}`} value={step.action} editable={stepEditable} disabled={saving}
          onSave={(action) => onChange((steps) => steps.map((current, i) => i === index ? { ...current, action } : current))} />
        {step.expected !== undefined && <Stack spacing={0.25} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: "success.light" }}>Expected</Typography>
          </Stack>
          <InlineMarkdown id={`step-${number}-expected`} coordinator={markdownEditor}
            label={`Expected result for step ${number}`} value={step.expected ?? ""} editable={stepEditable} disabled={saving}
            onSave={(expected) => onChange((steps) => steps.map((current, i) => i === index ? { ...current, expected } : current))} />
        </Stack>}
      </Stack>
    </Stack>
    {(step.steps ?? []).map((child, childIndex) => renderStep(child, childIndex, number, editable, saving, (update) => onChange((steps) =>
      steps.map((current, i) => i === index ? { ...current, steps: update(current.steps) } : current)), markdownEditor,
      [...path, childIndex], templateActions, templateNames, templateId, templateRootPath, templateRootNumber))}
  </Stack>;
}

function InlineText({ value, label, editable, disabled = false, multiline = false, variant = "body2", revertOnError = false, onSave }: {
  value: string;
  label: string;
  editable: boolean;
  disabled?: boolean;
  multiline?: boolean;
  variant?: TypographyProps["variant"];
  revertOnError?: boolean;
  onSave: (value: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const skipBlurRef = useRef(false);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  const save = async () => {
    if (savingRef.current) return;
    if (skipBlurRef.current) { skipBlurRef.current = false; return; }
    const next = draft.trim();
    if (next === value.trim()) { setEditing(false); return; }
    savingRef.current = true;
    setSaving(true);
    try { await onSave(next); setEditing(false); }
    catch {
      if (revertOnError) { setDraft(value); setEditing(false); }
    }
    finally { savingRef.current = false; setSaving(false); }
  };
  if (editing) return <TextField autoFocus fullWidth size="small" variant="standard" multiline={multiline}
    minRows={multiline ? 2 : undefined} value={draft} disabled={saving || disabled} inputProps={{ "aria-label": label }}
    onChange={(event) => setDraft(event.target.value)} onBlur={() => { void save(); }}
    onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); skipBlurRef.current = true; setDraft(value); setEditing(false); }
      if (event.key === "Enter" && !multiline) { event.preventDefault(); void save(); }
    }} />;
  return <Typography variant={variant} color={value ? undefined : "text.secondary"} sx={{ whiteSpace: multiline ? "pre-wrap" : undefined,
    cursor: editable ? "text" : undefined, minHeight: value ? undefined : "1.25em" }} onClick={() => editable && !disabled && setEditing(true)}>
    {value || (editable ? `Add ${label.toLowerCase()}` : "—")}
  </Typography>;
}

function InlineSelect<T extends string>({ value, label, editable, disabled = false, options, display, onSave }: {
  value: T;
  label: string;
  editable: boolean;
  disabled?: boolean;
  options: readonly T[];
  display?: ReactNode;
  onSave: (value: T) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) return <TextField autoFocus select size="small" variant="standard" label={label} value={value} disabled={disabled}
    onChange={(event) => { if (disabled) return; setEditing(false); void onSave(event.target.value as T); }} onBlur={() => setEditing(false)}>
    {options.map((option) => <MenuItem key={option} value={option}>{option.replaceAll("_", " ")}</MenuItem>)}
  </TextField>;
  return <Box component="span" sx={{ display: "inline-flex", cursor: editable ? "pointer" : undefined, textTransform: "capitalize" }}
    onClick={() => editable && !disabled && setEditing(true)}>{display ?? <Typography variant="body2">{value.replaceAll("_", " ")}</Typography>}</Box>;
}

function optionForLabel(label: string, options: TestcaseBaseOption[]): TestcaseBaseOption {
  return options.find((option) => option.label === label) ?? { label, icon: "Circle", color: "#64748b" };
}

function InlineTeamSelect({ value, options, editable, saving = false, onSave }: {
  value: string;
  options: TestcaseBaseOption[];
  editable: boolean;
  saving?: boolean;
  onSave: (value: string) => Promise<void> | void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const selected = value ? optionForLabel(value, options) : null;
  const choices = selected && !options.some((option) => option.label === selected.label) ? [...options, selected] : options;
  const filteredChoices = choices.filter((option) => option.label.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  const openMenu = (anchor: HTMLElement) => { setAnchorEl(anchor); setFilter(""); };
  const closeMenu = () => { setAnchorEl(null); setFilter(""); };
  const choose = (team: string) => {
    if (saving) return;
    closeMenu();
    if (team !== value) void Promise.resolve(onSave(team));
  };
  const pickerProps = editable ? {
    deleteIcon: options.length || value ? <ChevronDown size={14} /> : undefined,
    onDelete: (event: React.MouseEvent<HTMLElement>) => { if (!saving) openMenu(event.currentTarget); },
    sx: {
      width: "fit-content",
      maxWidth: "100%",
      justifyContent: "space-between",
      "& .MuiChip-icon": { flexShrink: 0 },
      "& .MuiChip-label": { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
      "& .MuiChip-deleteIcon": { color: "inherit", flexShrink: 0, marginLeft: "4px", marginRight: "4px" },
    },
  } : undefined;

  return <>
    {selected
      ? <FieldOptionBadge option={selected} chipProps={pickerProps} />
      : editable
        ? <Chip size="small" variant="outlined" label={options.length ? "Select team" : "Add team options in project settings"}
          disabled={options.length === 0} deleteIcon={pickerProps?.deleteIcon}
          onDelete={options.length ? (event) => { if (!saving) openMenu(event.currentTarget); } : undefined}
          sx={{
            width: "fit-content",
            maxWidth: "100%",
            justifyContent: "space-between",
            "& .MuiChip-label": { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
            "& .MuiChip-deleteIcon": { color: "inherit", flexShrink: 0, marginLeft: "4px", marginRight: "4px" },
          }} />
        : <Typography variant="body2">—</Typography>}
    <FilterableChoiceMenu anchorEl={anchorEl} filter={filter} onFilterChange={setFilter} onClose={closeMenu} disabled={saving}
      hasMatches={filteredChoices.length > 0 || Boolean(value)}>
      {value && <MenuItem disabled={saving} onClick={() => choose("")}>Clear</MenuItem>}
      {filteredChoices.map((option) => <MenuItem key={option.label} selected={option.label === value} disabled={saving}
        onClick={() => choose(option.label)}><FieldOptionBadge option={option} /></MenuItem>)}
    </FilterableChoiceMenu>
  </>;
}

function InlineTagSelect({ value, options, editable, saving = false, onSave }: {
  value: string[];
  options: TestcaseBaseOption[];
  editable: boolean;
  saving?: boolean;
  onSave: (value: string[]) => Promise<void> | void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  if (!editable) return value.length
    ? <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.5}>
      {value.map((label) => <FieldOptionBadge key={label} option={optionForLabel(label, options)} />)}
    </Stack>
    : <Typography variant="body2">—</Typography>;
  const selected = value.map((label) => optionForLabel(label, options));
  const choices = [...options, ...selected.filter((option) => !options.some((item) => item.label === option.label))];
  const filteredChoices = choices.filter((option) => option.label.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  const openMenu = (anchor: HTMLElement) => { setAnchorEl(anchor); setFilter(""); };
  const closeMenu = () => { setAnchorEl(null); setFilter(""); };
  const choose = (label: string) => {
    if (saving) return;
    const next = value.includes(label) ? value.filter((item) => item !== label) : [...value, label];
    void Promise.resolve(onSave(next));
  };
  return <>
    <Box component="button" type="button" disabled={choices.length === 0} onClick={(event) => { if (!saving) openMenu(event.currentTarget); }}
      sx={{ display: "inline-flex", flexWrap: "wrap", gap: 0.5, alignItems: "center", border: 0, p: 0, bgcolor: "transparent",
        cursor: choices.length ? "pointer" : "default", textAlign: "left", maxWidth: 280 }}>
      {selected.length ? selected.map((option) => <FieldOptionBadge key={option.label} option={option} />)
        : <Typography variant="body2" color="text.secondary">{options.length ? "Select tags" : "Add tag options in project settings"}</Typography>}
    </Box>
    <FilterableChoiceMenu anchorEl={anchorEl} filter={filter} onFilterChange={setFilter} onClose={closeMenu} disabled={saving} hasMatches={filteredChoices.length > 0}>
      {filteredChoices.map((option) => <MenuItem key={option.label} selected={value.includes(option.label)} disabled={saving} onClick={() => choose(option.label)}>
        <Checkbox size="small" checked={value.includes(option.label)} />
        <FieldOptionBadge option={option} />
      </MenuItem>)}
    </FilterableChoiceMenu>
  </>;
}

export function CopyLink({ path }: { path: string }) {
  const { showAlert } = useAlerts();
  return (
    <Tooltip title="Copy link">
      <IconButton size="small" aria-label="Copy link" onClick={async () => {
        const href = new URL(path, window.location.origin).href;
        try {
          await navigator.clipboard.writeText(href);
          showAlert("Link copied", "success");
        } catch {
          window.prompt("Copy link", href);
        }
      }}><Link2 size={17} /></IconButton>
    </Tooltip>
  );
}

export function SectionTrail({ sections, sectionId, rootName = "All cases", onNavigate }: {
  sections: Map<string, TestcaseSection>;
  sectionId: string | null;
  rootName?: string;
  onNavigate: (id: string | null) => void;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.6, color: "text.secondary" }}>
      <Folder size={14} />
      <Link component="button" variant="body2" color="inherit" underline="hover" onClick={() => onNavigate(null)}>{rootName}</Link>
      {sectionPath(sections, sectionId).map((part) => (
        <Fragment key={part.id}>
          <ChevronRight size={13} />
          <Link component="button" variant="body2" color="inherit" underline="hover"
            sx={{ overflowWrap: "anywhere", textAlign: "left" }} onClick={() => onNavigate(part.id)}>{part.name}</Link>
        </Fragment>
      ))}
    </Stack>
  );
}

export function CaseDetail({ item, standalone, sections, rootName, fieldSections, customFields, teamOptions, tagOptions, editable,
  saving = false, stepTemplates, stepTemplatesLoading, onSaveStepTemplate, onUpdate, onRemove, onNavigate, onSection }: {
  item: Testcase;
  standalone: boolean;
  sections: Map<string, TestcaseSection>;
  rootName: string;
  fieldSections: TestcaseFieldSection[];
  customFields: TestcaseCustomField[];
  teamOptions: TestcaseBaseOption[];
  tagOptions: TestcaseBaseOption[];
  editable: boolean;
  saving?: boolean;
  stepTemplates: TestcaseStepTemplate[];
  stepTemplatesLoading: boolean;
  onSaveStepTemplate: (draft: TestcaseStepTemplateWrite, id?: string) => Promise<TestcaseStepTemplate>;
  onUpdate: (draft: TestcaseWrite) => Promise<void>;
  onRemove: () => void;
  onNavigate: (href: string) => void;
  onSection: (id: string | null) => void;
}) {
  const base = `/projects/${item.projectId}`;
  const full = `${base}/testcases/${item.id}`;
  const [fieldSectionState, setFieldSectionState] = useState(() => ({
    projectId: item.projectId,
    openById: readFieldSectionOpenState(item.projectId),
  }));
  const fieldSectionOpenById = fieldSectionState.projectId === item.projectId
    ? fieldSectionState.openById
    : readFieldSectionOpenState(item.projectId);
  const toggleFieldSection = (sectionId: string) => {
    const next = { ...fieldSectionOpenById, [sectionId]: !(fieldSectionOpenById[sectionId] ?? true) };
    setFieldSectionState({ projectId: item.projectId, openById: next });
    try { localStorage.setItem(`qamelot:testcase-field-sections:${item.projectId}`, JSON.stringify(next)); }
    catch { /* the section still toggles in memory */ }
  };
  const save = (patch: Partial<TestcaseWrite>) => onUpdate({ ...item, ...patch });
  const fieldEditable = editable;
  const updateSteps = async (update: (steps: TestcaseStep[]) => TestcaseStep[]) => save({ steps: update(item.steps) });
  const [moving, setMoving] = useState(false);
  const [savingMove, setSavingMove] = useState(false);
  const [templateRequest, setTemplateRequest] = useState<StepTemplateDialogRequest | null>(null);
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
      if (!activeMarkdownEditorRef.current || activeMarkdownEditorRef.current.id === id) {
        activeMarkdownEditorRef.current = { id, commit };
      }
    },
    finish: (id) => {
      if (activeMarkdownEditorRef.current?.id === id) activeMarkdownEditorRef.current = null;
    },
  };
  const moveOptions = [{ id: null as string | null, label: rootName }, ...sectionChoices(sections).map((section) => ({ id: section.id, label: section.name }))];
  const currentMoveTarget = moveOptions.find((option) => option.id === item.sectionId) ?? moveOptions[0]!;
  const customFieldsIn = (sectionId: string) => customFields.filter((field) => field.sectionId === sectionId).map((field) => (
    <CustomFieldView key={field.id} field={field} value={item.customFields[field.id]} editable={editable} saving={saving}
      onSave={(value) => save({ customFields: { ...item.customFields, [field.id]: value } })} />
  ));
  const openSection = (id: string | null) => {
    if (standalone) {
      const href = `${base}/testcases${id ? `?section=${encodeURIComponent(id)}` : ""}`;
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    onSection(id);
  };
  const moveTo = async (target: (typeof moveOptions)[number] | null) => {
    if (!target || target.id === item.sectionId || savingMove) {
      if (target?.id === item.sectionId) setMoving(false);
      return;
    }
    setSavingMove(true);
    try {
      await save({ sectionId: target.id });
      setMoving(false);
    } catch { /* the page surfaces the save error */ }
    finally { setSavingMove(false); }
  };
  const templateActions: StepTemplateActions = {
    save: (path, step, number) => setTemplateRequest({ kind: "save", path, step, number }),
    edit: (templateId, number) => {
      const template = stepTemplates.find((item) => item.id === templateId);
      if (template) setTemplateRequest({ kind: "edit", template, number });
    },
    insert: (path) => setTemplateRequest({ kind: "insert", path }),
    unlink: (path) => {
      void updateSteps((steps) => updateStepAtPath(steps, path, (step) => {
        const { templateId: _templateId, ...content } = step;
        return content;
      }));
    },
  };
  const templateNames = new Map(stepTemplates.map((template) => [template.id, template.name]));
  const baseFieldVisible = (sectionId: string, fieldId: string) =>
    !(fieldSections.find((section) => section.id === sectionId)?.hiddenFieldIds ?? []).includes(fieldId);
  const saveTemplate = async (name: string, step: TestcaseStep, templateId?: string) => {
    const saved = await onSaveStepTemplate({ name, step }, templateId);
    if (templateRequest?.kind === "save") {
      await updateSteps((steps) => updateStepAtPath(steps, templateRequest.path, () => ({ ...saved.step, templateId: saved.id })));
    }
  };
  const insertTemplate = async (template: TestcaseStepTemplate) => {
    if (templateRequest?.kind !== "insert") return;
    const path = templateRequest.path;
    const index = path[path.length - 1];
    if (index === undefined) return;
    const linkedStep = { ...template.step, templateId: template.id };
    await updateSteps((steps) => updateStepListAtPath(steps, path.slice(0, -1), (siblings) => [
      ...siblings.slice(0, index + 1), linkedStep, ...siblings.slice(index + 1),
    ]));
  };
  return (
    <Stack spacing={2.25} sx={{ overflowWrap: "anywhere" }}>
      <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
        <Box sx={{ border: 1, borderColor: "primary.main", borderRadius: 1, px: 1 }}>
          <Typography variant="caption" color="primary">{item.caseKey}</Typography>
        </Box>
        <Box sx={{ display: "flex", flex: "1 1 200px", minWidth: 0, alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Box sx={{ flex: "0 1 auto", minWidth: 0 }}>
            <InlineText label="Title" value={item.title} editable={fieldEditable} disabled={saving} variant="h6" onSave={(title) => save({ title })} />
          </Box>
          {baseFieldVisible("general", "status") && <TestcaseStatusChip status={item.status} editable={editable} disabled={saving}
            onChange={(status) => { void save({ status }).catch(() => undefined); }} />}
        </Box>
        <Box sx={{ flex: 1 }} />
        {editable && <Button startIcon={<Play size={15} />} size="small" disabled={saving}
          onClick={() => onNavigate(`${base}/test-runs?new=1&case=${item.id}`)}>Plan run</Button>}
        <CopyLink path={standalone ? full : `${base}/testcases?case=${item.id}`} />
        {!standalone && <Tooltip title="Open case page">
          <IconButton size="small" aria-label="Open case page" href={full} onClick={(event) => {
            if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onNavigate(full); }
          }}><ArrowUpRight size={18} /></IconButton>
        </Tooltip>}
        {editable && <Tooltip title="Delete test case"><IconButton size="small" aria-label="Delete test case" disabled={saving} onClick={onRemove}><Trash2 size={16} /></IconButton></Tooltip>}
      </Stack>
      <Stack direction="row" alignItems="center" sx={{ flexWrap: "wrap", gap: 1 }}>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <SectionTrail sections={sections} sectionId={item.sectionId} rootName={rootName} onNavigate={openSection} />
        </Box>
        {editable && (moving ? <Stack direction="row" alignItems="center" spacing={1}>
          <Autocomplete options={moveOptions} size="small" autoHighlight disableClearable value={currentMoveTarget}
            getOptionLabel={(option) => option.label}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_, target) => { void moveTo(target); }}
            disabled={savingMove || !editable}
            renderInput={(params) => <TextField {...params} label="Move to section" />}
            sx={{ minWidth: 240, width: { xs: "100%", sm: 300 } }} />
          <Link component="button" type="button" variant="body2" underline="none" onClick={() => setMoving(false)}
            sx={{ cursor: "pointer", "&:hover": { textDecoration: "underline" } }}>Cancel</Link>
        </Stack> : <Link component="button" type="button" variant="body2" underline="none" onClick={() => setMoving(true)}
          sx={{ cursor: "pointer", "&:hover": { textDecoration: "underline" } }}>Move</Link>)}
      </Stack>
      <Stack spacing={2}>
        {fieldSections.filter((section) => section.visible !== false).map((section) => {
          let content: ReactNode;
          if (section.id === "automation") {
            content = <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", columnGap: 3.5, rowGap: 2 }}>
          {baseFieldVisible(section.id, "automationStatus") && <MetaField label="Automation status"><TestcaseAutomationStatusChip status={item.automationStatus} editable={editable} disabled={saving}
                onChange={(automationStatus) => { void save({ automationStatus }).catch(() => undefined); }} /></MetaField>
              }
              {baseFieldVisible(section.id, "automatedTestName") && <MetaField label="Linked automated test"><InlineText label="Linked automated test" value={item.automatedTestName} editable={fieldEditable} disabled={saving}
                onSave={(automatedTestName) => save({ automatedTestName })} /></MetaField>}
              {customFieldsIn("automation")}
            </Box>;
          } else if (section.id === "source") {
            content = <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", columnGap: 3.5, rowGap: 2 }}>
              {baseFieldVisible(section.id, "source") && <MetaField label="Source"><InlineSelect value={item.source} label="Source" editable={fieldEditable} disabled={saving} options={["qamelot", "external"]}
                onSave={(source) => save({ source })} /></MetaField>}
              {baseFieldVisible(section.id, "externalId") && <MetaField label="External ID"><InlineText label="External ID" value={item.externalId} editable={fieldEditable} disabled={saving}
                onSave={(externalId) => save({ externalId })} /></MetaField>}
              {baseFieldVisible(section.id, "externalUrl") && <MetaField label="External link"><InlineText label="External link" value={item.externalUrl} editable={fieldEditable} disabled={saving}
                onSave={(externalUrl) => save({ externalUrl })} />
                {!editable && /^https?:\/\//i.test(item.externalUrl) && <Link href={item.externalUrl} target="_blank" rel="noreferrer" variant="caption">Open link <ExternalLink size={12} /></Link>}
              </MetaField>}
              {customFieldsIn("source")}
            </Box>;
          } else if (section.id === "general") {
            content = <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", columnGap: 3.5, rowGap: 2 }}>
              {baseFieldVisible(section.id, "team") && <MetaField label="Team" compact><InlineTeamSelect value={item.team} options={teamOptions} editable={editable} saving={saving}
                onSave={(team) => save({ team })} /></MetaField>}
              {baseFieldVisible(section.id, "tags") && <MetaField label="Tags"><InlineTagSelect value={item.tags} options={tagOptions} editable={editable} saving={saving}
                onSave={(tags) => save({ tags: [...new Set(tags)] })} /></MetaField>}
              {customFieldsIn("general")}
            </Box>;
          } else {
            content = <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", columnGap: 3.5, rowGap: 2 }}>
              {customFieldsIn(section.id)}
            </Box>;
          }
          return <FieldSection key={section.id} id={section.id} title={section.name}
            open={fieldSectionOpenById[section.id] ?? true} onToggle={() => toggleFieldSection(section.id)}>{content}</FieldSection>;
        })}
      </Stack>
      <Stack spacing={3}>
        <Box>
          <Typography variant="subtitle2" fontWeight={600}>Description</Typography>
          <Box sx={{ mt: 0.5 }}><InlineMarkdown id="description" coordinator={markdownEditor} label="Description" value={item.description} editable={fieldEditable} disabled={saving}
            onSave={(description) => save({ description })} /></Box>
        </Box>
        <Box>
          <Typography variant="subtitle2" fontWeight={600}>Preconditions</Typography>
          <Box sx={{ mt: 0.5 }}><InlineMarkdown id="preconditions" coordinator={markdownEditor} label="Preconditions" value={item.preconditions} editable={fieldEditable} disabled={saving}
            onSave={(preconditions) => save({ preconditions })} /></Box>
        </Box>
      </Stack>
      <Divider />
      <Stack spacing={1.5}>
        <Typography variant="subtitle2" fontWeight={600}>Steps · {totalSteps(item.steps)}</Typography>
        {!item.steps.length && <Typography variant="body2" color="text.secondary">No steps defined.</Typography>}
        {item.steps.map((step, index) => renderStep(step, index, "", fieldEditable, saving, updateSteps, markdownEditor,
          [index], templateActions, templateNames))}
        {fieldEditable && <Link component="button" type="button" variant="body2" underline="none" aria-disabled={saving || undefined}
          sx={{ alignSelf: "flex-start", cursor: "pointer", "&:hover": { textDecoration: "underline" } }}
          onClick={() => { if (!saving) void updateSteps((steps) => [...steps, { action: "New step", steps: [] }]); }}>Add step</Link>}
      </Stack>
      <Divider />
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={0.5} rowGap={0.25}>
        <Typography variant="caption" color="text.secondary" sx={{ height: 20, display: "inline-flex", alignItems: "center", lineHeight: "20px" }}>
          Created {formatTestrunDateTime(item.createdAt)} by
        </Typography>
        <AuthorIdentity author={item.createdBy} onNavigate={onNavigate} />
        <Typography variant="caption" color="text.secondary" sx={{ px: 0.25, height: 20, display: "inline-flex", alignItems: "center", lineHeight: "20px" }}>·</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ height: 20, display: "inline-flex", alignItems: "center", lineHeight: "20px" }}>
          Updated {formatTestrunDateTime(item.updatedAt)} by
        </Typography>
        <AuthorIdentity author={item.updatedBy} onNavigate={onNavigate} />
      </Stack>
      <StepTemplateDialog request={templateRequest} templates={stepTemplates} loading={stepTemplatesLoading}
        onClose={() => setTemplateRequest(null)} onSave={saveTemplate} onSelect={insertTemplate} />
    </Stack>
  );
}

function AuthorIdentity({ author, onNavigate }: {
  author: Testcase["createdBy"];
  onNavigate: (href: string) => void;
}) {
  const name = author?.displayName ?? "Unknown author";
  const identity = <>
    <ProjectAvatar name={name} avatar={author?.avatar ?? ""} size={20} />
    <Typography variant="caption" color="inherit" sx={{ lineHeight: 1.2 }}>{name}</Typography>
  </>;
  if (!author) {
    return <Stack direction="row" alignItems="center" spacing={0.5} sx={{ height: 20 }}>{identity}</Stack>;
  }
  return <Link component="button" type="button" color="inherit" underline="none"
    onClick={() => onNavigate(`/users/${author.id}`)}
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, p: 0, border: 0, bgcolor: "transparent",
      height: 20, cursor: "pointer", "&:hover .author-name": { textDecoration: "underline" } }}>
    <ProjectAvatar name={name} avatar={author.avatar} size={20} />
    <Typography className="author-name" variant="caption" color="inherit" sx={{ lineHeight: 1.2 }}>{name}</Typography>
  </Link>;
}

function MetaField({ label, vertical = false, compact = false, children }: {
  label: string;
  vertical?: boolean;
  compact?: boolean;
  children: ReactNode;
}) {
  return <Stack direction="column" spacing={0.25} sx={{ minWidth: vertical || compact ? 0 : 120, width: vertical ? "100%" : "fit-content",
    maxWidth: "100%", flex: "0 1 auto" }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>{children}
  </Stack>;
}
