import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, IconButton, MenuItem, Stack, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import {
  defaultTestcaseFieldSections,
  projectAutoTestExportFieldLabels,
  type ProjectAutoTestExportField,
  type ProjectAutoTestExportKey,
  testcaseCustomFieldTypes,
  type TestcaseBaseOption,
  type TestcaseCustomField,
  type TestcaseCustomFieldType,
  type TestcaseFieldOption,
  type TestcaseFieldSection,
} from "@qamelot/contracts";
import { Bot, Eye, EyeOff, FolderPlus, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { FieldOptionBadge, IconPicker } from "../components/FieldOptionControls";
import { ProjectSettingsSection } from "./ProjectSettingsSection";

const builtinSectionIds = new Set(defaultTestcaseFieldSections.map((section) => section.id));
const fieldTypeLabels: Record<TestcaseCustomFieldType, string> = {
  text: "Text",
  textArea: "Text area",
  select: "Single select",
  multiSelect: "Multi select",
  boolean: "Boolean",
};

function newId() {
  return crypto.randomUUID();
}

function newOption(label = "Option"): TestcaseFieldOption {
  return { id: newId(), label, icon: "Circle", color: "#64748b" };
}

function newField(sectionId: string): TestcaseCustomField {
  return { id: newId(), name: "", sectionId, type: "text", options: [] };
}

export function TestcaseFieldSettings({ sections, fields, teamOptions, tagOptions, autoTestExportEnabled, autoTestExportFields,
  onAutoTestExportEnabledChange, onAutoTestExportFieldsChange, disabled, onChange, showTopBorder = true }: {
  sections: TestcaseFieldSection[];
  fields: TestcaseCustomField[];
  teamOptions: TestcaseBaseOption[];
  tagOptions: TestcaseBaseOption[];
  autoTestExportEnabled: boolean;
  autoTestExportFields: ProjectAutoTestExportKey[];
  onAutoTestExportEnabledChange: (enabled: boolean) => void;
  onAutoTestExportFieldsChange: (fields: ProjectAutoTestExportKey[]) => void;
  disabled: boolean;
  onChange: (sections: TestcaseFieldSection[], fields: TestcaseCustomField[], teamOptions: TestcaseBaseOption[], tagOptions: TestcaseBaseOption[]) => void;
  showTopBorder?: boolean;
}) {
  const [sectionName, setSectionName] = useState("");
  const [sectionIssue, setSectionIssue] = useState("");
  const [editingField, setEditingField] = useState<TestcaseCustomField | null>(null);
  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(null);
  const [dropSectionId, setDropSectionId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [editingBaseOptions, setEditingBaseOptions] = useState<"team" | "tags" | null>(null);

  const setFieldVisible = (sectionId: string, fieldId: string, visible: boolean) => onChange(
    sections.map((section) => section.id !== sectionId ? section : {
      ...section,
      hiddenFieldIds: visible
        ? (section.hiddenFieldIds ?? []).filter((id) => id !== fieldId)
        : [...new Set([...(section.hiddenFieldIds ?? []), fieldId])],
    }), fields, teamOptions, tagOptions,
  );
  const setExportEnabledFor = (field: ProjectAutoTestExportKey, checked: boolean) => onAutoTestExportFieldsChange(checked
    ? [...new Set([...autoTestExportFields, field])]
    : autoTestExportFields.filter((item) => item !== field));
  const exportControl = (field: ProjectAutoTestExportKey, label: string) => {
    const checked = autoTestExportFields.includes(field);
    return <Tooltip title={checked ? `Allow automated results to update ${label}` : `Do not sync ${label}`}>
      <span><IconButton size="small" aria-label={`${checked ? "Disable" : "Enable"} automated sync for ${label}`}
        aria-pressed={checked} disabled={disabled || !autoTestExportEnabled} onClick={() => setExportEnabledFor(field, !checked)}
        sx={{ color: checked ? "primary.main" : "text.secondary" }}>
        <Bot size={16} />
      </IconButton></span>
    </Tooltip>;
  };
  const visibilityControl = (section: TestcaseFieldSection, id: string, label: string) => {
    const visible = !(section.hiddenFieldIds ?? []).includes(id);
    return <Tooltip title={`${visible ? "Hide" : "Show"} ${label}`}>
      <span><IconButton size="small" aria-label={`${visible ? "Hide" : "Show"} ${label}`} aria-pressed={visible}
        disabled={disabled} onClick={() => setFieldVisible(section.id, id, !visible)}
        sx={{ color: visible ? "success.main" : "action.disabled" }}>
        {visible ? <Eye size={16} /> : <EyeOff size={16} />}
      </IconButton></span>
    </Tooltip>;
  };
  const defaultField = (section: TestcaseFieldSection, id: string, label: string, type: string,
    exportField?: ProjectAutoTestExportField, editBaseOptions?: "team" | "tags") => <Stack key={id} direction="row" alignItems="center"
      spacing={0.75} sx={{ minHeight: 34, px: 0.5, borderBottom: 1, borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
      <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{label}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{`Basic ${type}`}</Typography>
      </Stack>
      <Box sx={{ flex: 1 }} />
      {exportField && exportControl(exportField, label)}
      {editBaseOptions && <Tooltip title={`Configure ${label} options`}>
        <span><IconButton size="small" aria-label={`Configure ${label} options`} disabled={disabled}
          onClick={() => setEditingBaseOptions(editBaseOptions)}><Pencil size={15} /></IconButton></span>
      </Tooltip>}
      {visibilityControl(section, id, label)}
    </Stack>;

  const addSection = () => {
    const name = sectionName.trim();
    if (!name) return;
    if (sections.some((section) => section.name.toLowerCase() === name.toLowerCase())) {
      setSectionIssue("A section with this name already exists.");
      return;
    }
    onChange([...sections, { id: newId(), name, visible: true }], fields, teamOptions, tagOptions);
    setSectionName("");
    setSectionIssue("");
  };

  const removeSection = (sectionId: string) => {
    if (builtinSectionIds.has(sectionId)) return;
    onChange(
      sections.filter((section) => section.id !== sectionId),
      fields.map((field) => field.sectionId === sectionId ? { ...field, sectionId: "other" } : field),
      teamOptions,
      tagOptions,
    );
  };

  const reorderSection = (sourceId: string, targetId: string) => {
    const sourceIndex = sections.findIndex((section) => section.id === sourceId);
    const targetIndex = sections.findIndex((section) => section.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const next = [...sections];
    const [moved] = next.splice(sourceIndex, 1);
    if (moved) next.splice(targetIndex, 0, moved);
    onChange(next, fields, teamOptions, tagOptions);
  };

  const saveField = (field: TestcaseCustomField) => {
    const current = fields.some((item) => item.id === field.id);
    onChange(sections, current ? fields.map((item) => item.id === field.id ? field : item) : [...fields, field], teamOptions, tagOptions);
    setEditingField(null);
  };

  const removeField = (fieldId: string) => {
    onChange(sections, fields.filter((field) => field.id !== fieldId), teamOptions, tagOptions);
    onAutoTestExportFieldsChange(autoTestExportFields.filter((item) => item !== `customField:${fieldId}`));
  };

  return <ProjectSettingsSection title="Testcase fields" expanded={expanded} onChange={setExpanded} showTopBorder={showTopBorder}>
      <Stack spacing={1.25}>
        <Stack spacing={0.25}>
          <FormControlLabel control={<Switch checked={autoTestExportEnabled} disabled={disabled}
            onChange={(_, checked) => onAutoTestExportEnabledChange(checked)} />}
            label="Sync successful automated test results to test cases" />
          <Typography variant="body2" color="text.secondary">Choose which mapped test case fields the exporter may replace when a test passes.</Typography>
        </Stack>

        <Box sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 1 }}>
          <Typography variant="subtitle2" fontWeight={600}>Base fields outside sections</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
            These basic fields are displayed outside the sections on each test case.
          </Typography>
          <Stack>
            {([
              ["caseKey", "text"], ["title", "text"], ["description", "text area"], ["preconditions", "text area"],
              ["steps", "steps"], ["sectionId", "section"],
            ] as const).map(([field, type]) => <Stack key={field} direction="row" alignItems="center" spacing={0.75}
              sx={{ minHeight: 34, px: 0.5, borderBottom: 1, borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
              <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{projectAutoTestExportFieldLabels[field]}</Typography>
              <Typography variant="caption" color="text.secondary">{`Basic ${type}`}</Typography>
              <Box sx={{ flex: 1 }} />
              {exportControl(field, projectAutoTestExportFieldLabels[field])}
            </Stack>)}
          </Stack>
        </Box>

        <Box sx={{ pt: 0.5 }}>
          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.75 }}>Sections</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }}>
            <TextField size="small" fullWidth label="New section" value={sectionName} disabled={disabled}
              error={Boolean(sectionIssue)} helperText={sectionIssue || "Additional sections appear after the default sections."}
              onChange={(event) => { setSectionName(event.target.value); setSectionIssue(""); }}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addSection(); } }} />
            <Button variant="outlined" startIcon={<FolderPlus size={16} />} disabled={disabled || !sectionName.trim()}
              onClick={addSection} sx={{ minWidth: 156, height: 40, whiteSpace: "nowrap", flexShrink: 0 }}>Add section</Button>
          </Stack>
        </Box>

        {sections.map((section) => {
      const sectionFields = fields.filter((field) => field.sectionId === section.id);
      const builtin = builtinSectionIds.has(section.id);
      const baseFields = section.id === "general"
        ? <>
          {defaultField(section, "status", "Status", "single select · 5 options", "status")}
          {defaultField(section, "team", "Team", `single select · ${teamOptions.length} options`, "team", "team")}
          {defaultField(section, "tags", "Tags", `multi select · ${tagOptions.length} options`, "tags", "tags")}
        </>
        : section.id === "automation"
          ? <>
            {defaultField(section, "automationStatus", "Automation status", "single select · 2 options", "automationStatus")}
            {defaultField(section, "automatedTestName", "Linked automated test", "text", "automatedTestName")}
          </>
          : section.id === "source"
            ? <>
              {defaultField(section, "source", "Source", "single select · 2 options", "source")}
              {defaultField(section, "externalId", "External ID", "text", "externalId")}
              {defaultField(section, "externalUrl", "External link", "link", "externalUrl")}
            </>
            : null;
      return <Box key={section.id} onDragOver={(event) => {
        if (draggingSectionId && draggingSectionId !== section.id) {
          event.preventDefault();
          setDropSectionId(section.id);
        }
      }} onDrop={(event) => {
        event.preventDefault();
        const sourceId = event.dataTransfer.getData("text/plain") || draggingSectionId;
        if (sourceId) reorderSection(sourceId, section.id);
        setDraggingSectionId(null);
        setDropSectionId(null);
      }} sx={{ p: 1.25, border: 1, borderColor: dropSectionId === section.id ? "primary.main" : "divider", borderRadius: 1,
        opacity: draggingSectionId === section.id ? 0.6 : 1, transition: "border-color 120ms, opacity 120ms" }}>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 0.5 }}>
          <Tooltip title="Drag to reorder">
            <span draggable={!disabled} aria-label={`Reorder ${section.name} section`} onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", section.id);
              setDraggingSectionId(section.id);
            }} onDragEnd={() => { setDraggingSectionId(null); setDropSectionId(null); }}
              style={{ display: "inline-flex", cursor: disabled ? "default" : "grab", color: "var(--mui-palette-text-secondary)" }}>
              <GripVertical size={17} />
            </span>
          </Tooltip>
          <Typography variant="subtitle2" fontWeight={600} sx={{ flex: 1 }}>{section.name}</Typography>
          {builtin && <Typography variant="caption" color="text.secondary">Default</Typography>}
          <Tooltip title={`${section.visible !== false ? "Hide" : "Show"} ${section.name} section`}>
            <span><IconButton size="small" aria-label={`${section.visible !== false ? "Hide" : "Show"} ${section.name} section`}
              aria-pressed={section.visible !== false} disabled={disabled}
              onClick={() => onChange(sections.map((item) => item.id === section.id
                ? { ...item, visible: item.visible === false } : item), fields, teamOptions, tagOptions)}
              sx={{ color: section.visible !== false ? "success.main" : "action.disabled" }}>
              {section.visible !== false ? <Eye size={16} /> : <EyeOff size={16} />}
            </IconButton></span>
          </Tooltip>
          {!builtin && <Tooltip title="Delete section; its fields move to Other">
            <span><IconButton size="small" disabled={disabled} aria-label={`Delete ${section.name} section`}
              onClick={() => removeSection(section.id)}><Trash2 size={15} /></IconButton></span>
          </Tooltip>}
          <Button size="small" startIcon={<Plus size={15} />} disabled={disabled}
            onClick={() => setEditingField(newField(section.id))}>Add field</Button>
        </Stack>
        <Stack>
          {baseFields}
          {sectionFields.length > 0 && <Typography variant="caption" color="text.secondary" sx={{ pt: 0.75, pb: 0.25 }}>Custom fields</Typography>}
          {sectionFields.length > 0 && <Stack>
            {sectionFields.map((field) => <Stack key={field.id} direction="row" alignItems="center" spacing={0.75}
              sx={{ minHeight: 34, px: 0.5, borderBottom: 1, borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
              <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{field.name}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                  {fieldTypeLabels[field.type]}{(field.type === "select" || field.type === "multiSelect") ? ` · ${field.options.length} options` : ""}
                </Typography>
              </Stack>
              <Box sx={{ flex: 1 }} />
              {exportControl(`customField:${field.id}`, field.name)}
              <Tooltip title={`Edit ${field.name}`}>
                <span><IconButton size="small" disabled={disabled} aria-label={`Edit ${field.name}`}
                  onClick={() => setEditingField({ ...field, options: field.options.map((option) => ({ ...option })) })}>
                  <Pencil size={15} />
                </IconButton></span>
              </Tooltip>
              <Tooltip title={`Delete ${field.name}`}>
                <span><IconButton size="small" disabled={disabled} aria-label={`Delete ${field.name}`}
                  onClick={() => removeField(field.id)}><Trash2 size={15} /></IconButton></span>
              </Tooltip>
            </Stack>)}
          </Stack>}
          {!baseFields && sectionFields.length === 0 && <Typography variant="caption" color="text.secondary">No fields in this section</Typography>}
        </Stack>
      </Box>;
        })}
        <FieldDialog field={editingField} sections={sections} disabled={disabled} onSave={saveField} onClose={() => setEditingField(null)} />
        <Dialog open={editingBaseOptions !== null} onClose={() => setEditingBaseOptions(null)} fullWidth maxWidth="md">
          <DialogTitle>Configure {editingBaseOptions === "team" ? "Team" : "Tags"} options</DialogTitle>
          <DialogContent dividers>
            {editingBaseOptions === "team" && <OptionEditor label="Team" values={teamOptions} disabled={disabled}
              onChange={(next) => onChange(sections, fields, next, tagOptions)} />}
            {editingBaseOptions === "tags" && <OptionEditor label="Tags" values={tagOptions} disabled={disabled}
              onChange={(next) => onChange(sections, fields, teamOptions, next)} />}
          </DialogContent>
          <DialogActions><Button onClick={() => setEditingBaseOptions(null)}>Done</Button></DialogActions>
        </Dialog>
      </Stack>
  </ProjectSettingsSection>;
}

function OptionEditor({ label, values, disabled, onChange }: {
  label: string;
  values: TestcaseBaseOption[];
  disabled: boolean;
  onChange: (values: TestcaseBaseOption[]) => void;
}) {
  const [draft, setDraft] = useState<TestcaseBaseOption>({ label: "", icon: "Circle", color: "#64748b" });
  const trimmed = draft.label.trim();
  const duplicate = values.some((value) => value.label.toLocaleLowerCase() === trimmed.toLocaleLowerCase());
  const add = () => {
    if (!trimmed || duplicate || values.length >= 100) return;
    onChange([...values, { ...draft, label: trimmed }]);
    setDraft({ label: "", icon: "Circle", color: "#64748b" });
  };
  const update = (index: number, patch: Partial<TestcaseBaseOption>) => onChange(
    values.map((value, position) => position === index ? { ...value, ...patch } : value),
  );
  return <Box>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={0.75} alignItems={{ sm: "flex-start" }}>
      <TextField size="small" fullWidth label={`New ${label.toLowerCase()}`} value={draft.label} disabled={disabled}
        helperText={duplicate ? "This option already exists." : "Options become badges on test cases."}
        error={duplicate} onChange={(event) => setDraft({ ...draft, label: event.target.value })}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} />
      <IconPicker value={draft.icon} disabled={disabled} onChange={(icon) => setDraft({ ...draft, icon })} />
      <TextField size="small" type="color" label="Color" value={draft.color} disabled={disabled}
        onChange={(event) => setDraft({ ...draft, color: event.target.value })} sx={{ width: 100 }} />
      <Button variant="outlined" size="small" disabled={disabled || !trimmed || duplicate || values.length >= 100}
        onClick={add} sx={{ minWidth: 84, height: 40 }}>Add</Button>
    </Stack>
    {values.length > 0 && <Stack spacing={0.75} sx={{ mt: 0.75, ml: 1.5, pl: 1.5, borderLeft: 1, borderColor: "divider" }}>
      {values.map((value, index) => <Stack key={`${value.label}-${index}`} direction={{ xs: "column", sm: "row" }}
        spacing={0.75} alignItems={{ sm: "center" }}>
        <TextField size="small" fullWidth label={`${label} option`} value={value.label} disabled={disabled}
          onChange={(event) => update(index, { label: event.target.value })} />
        <IconPicker value={value.icon} disabled={disabled} onChange={(icon) => update(index, { icon })} />
        <TextField size="small" type="color" label="Color" value={value.color} disabled={disabled}
          onChange={(event) => update(index, { color: event.target.value })} sx={{ width: 100 }} />
        <FieldOptionBadge option={value} />
        <Tooltip title={`Remove ${value.label}`}>
          <span><IconButton size="small" disabled={disabled} aria-label={`Remove ${value.label}`}
            onClick={() => onChange(values.filter((_, position) => position !== index))}><Trash2 size={15} /></IconButton></span>
        </Tooltip>
      </Stack>)}
    </Stack>}
  </Box>;
}

function FieldDialog({ field, sections, disabled, onSave, onClose }: {
  field: TestcaseCustomField | null;
  sections: TestcaseFieldSection[];
  disabled: boolean;
  onSave: (field: TestcaseCustomField) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<TestcaseCustomField | null>(null);
  const [error, setError] = useState("");
  const open = Boolean(field);
  useEffect(() => {
    setDraft(field ? { ...field, options: field.options.map((option) => ({ ...option })) } : null);
    setError("");
  }, [field?.id]);
  const current = field ? draft?.id === field.id ? draft : field : null;
  const patch = (update: Partial<TestcaseCustomField>) => {
    if (current) { setDraft({ ...current, ...update }); setError(""); }
  };
  const setType = (type: TestcaseCustomFieldType) => {
    if (!current) return;
    const options = type === "select" || type === "multiSelect"
      ? current.options.length ? current.options : [newOption("Option 1")]
      : [];
    patch({ type, options });
  };
  const patchOption = (index: number, update: Partial<TestcaseFieldOption>) => {
    if (!current) return;
    patch({ options: current.options.map((option, position) => position === index ? { ...option, ...update } : option) });
  };
  const save = () => {
    if (!current) return;
    const name = current.name.trim();
    if (!name) { setError("Enter a field name."); return; }
    if ((current.type === "select" || current.type === "multiSelect") &&
      (!current.options.length || current.options.some((option) => !option.label.trim()))) {
      setError("Add at least one option and give each option a name.");
      return;
    }
    onSave({ ...current, name, options: current.options.map((option) => ({ ...option, label: option.label.trim() })) });
  };

  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
    <DialogTitle>{current && field?.id === current.id && current.name ? "Edit testcase field" : "Add testcase field"}</DialogTitle>
    {current && <>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField autoFocus fullWidth size="small" label="Field name" value={current.name} disabled={disabled}
            onChange={(event) => patch({ name: event.target.value })} />
          <TextField select fullWidth size="small" label="Section" value={current.sectionId} disabled={disabled}
            onChange={(event) => patch({ sectionId: event.target.value })}>
            {sections.map((section) => <MenuItem key={section.id} value={section.id}>{section.name}</MenuItem>)}
          </TextField>
          <TextField select fullWidth size="small" label="Value type" value={current.type} disabled={disabled}
            onChange={(event) => setType(event.target.value as TestcaseCustomFieldType)}>
            {testcaseCustomFieldTypes.map((type) => <MenuItem key={type} value={type}>{fieldTypeLabels[type]}</MenuItem>)}
          </TextField>
          {(current.type === "select" || current.type === "multiSelect") && <Stack spacing={1}>
            <Typography variant="subtitle2">Values</Typography>
            {current.options.map((option, index) => <Stack key={option.id} direction={{ xs: "column", sm: "row" }} spacing={0.75} alignItems="center">
              <TextField size="small" fullWidth label="Label" value={option.label} disabled={disabled}
                onChange={(event) => patchOption(index, { label: event.target.value })} />
              <IconPicker value={option.icon} disabled={disabled}
                onChange={(icon) => patchOption(index, { icon })} />
              <TextField size="small" type="color" label="Color" value={option.color} disabled={disabled}
                onChange={(event) => patchOption(index, { color: event.target.value })} sx={{ width: 100 }} />
              <Tooltip title="Remove value">
                <span><IconButton size="small" disabled={disabled || current.options.length === 1}
                  onClick={() => patch({ options: current.options.filter((_, position) => position !== index) })}>
                  <Trash2 size={15} />
                </IconButton></span>
              </Tooltip>
            </Stack>)}
            <Button size="small" startIcon={<Plus size={15} />} disabled={disabled}
              onClick={() => patch({ options: [...current.options, newOption(`Option ${current.options.length + 1}`)] })}>
              Add value
            </Button>
          </Stack>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={disabled}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={disabled || !current.name.trim()}>Save field</Button>
      </DialogActions>
    </>}
  </Dialog>;
}
