import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  moveTestrunFormParam,
  testrunFormHasEmptyParamName,
  type TestrunForm,
  type TestrunFormPreset,
  type TestrunFormPresetVisibility,
} from "@qamelot/contracts";

import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import { ConfigureParamCard } from "./ConfigureParamCard";
import { ConfigureSaveBar, type ConfigureSaveTarget } from "./ConfigureSaveBar";
import {
  addDraftParam,
  draftFromForm,
  draftFromPreset,
  draftsEqual,
  removeDraftParam,
  updateDraftParam,
  type TestrunFormDraft,
} from "./formState";
import { PresetList } from "./PresetList";
import { testrunDialogPaperSx } from "./testrunUi";

export function ConfigureTestrunFormDialog({
  open,
  form,
  presets,
  canAdmin,
  pending,
  error,
  initialPresetId,
  onClose,
  onToggleFavorite,
  onSaveDefault,
  onSavePreset,
  onCreatePreset,
  onDeletePreset,
}: {
  open: boolean;
  form: TestrunForm;
  presets: TestrunFormPreset[];
  canAdmin: boolean;
  pending: boolean;
  error: string | null;
  initialPresetId?: string | null;
  onClose: () => void;
  onToggleFavorite: (preset: TestrunFormPreset) => void;
  onSaveDefault: (draft: TestrunFormDraft) => void;
  onSavePreset: (preset: TestrunFormPreset, draft: TestrunFormDraft, name: string, visibility: TestrunFormPresetVisibility) => void;
  onCreatePreset: (draft: TestrunFormDraft, name: string, visibility: TestrunFormPresetVisibility) => void;
  onDeletePreset: (preset: TestrunFormPreset) => void;
}) {
  const [selectedId, setSelectedId] = useState<"default" | string>("default");
  const [draft, setDraft] = useState<TestrunFormDraft>(() => draftFromForm(form));
  const [baseline, setBaseline] = useState<TestrunFormDraft>(() => draftFromForm(form));
  const [saveTarget, setSaveTarget] = useState<ConfigureSaveTarget>("default");
  const [presetName, setPresetName] = useState("");
  const [visibility, setVisibility] = useState<TestrunFormPresetVisibility>("personal");
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const dragFrom = useRef<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TestrunFormPreset | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const preset = initialPresetId ? presets.find((item) => item.id === initialPresetId) : undefined;
    if (preset) {
      loadPreset(preset);
      return;
    }
    loadDefault();
  }, [open]);

  function loadDefault() {
    const next = draftFromForm(form);
    setSelectedId("default");
    setDraft(next);
    setBaseline(next);
    setSaveTarget(canAdmin ? "default" : "new");
    setPresetName("");
    setVisibility("personal");
    setLocalError(null);
  }

  function loadPreset(preset: TestrunFormPreset) {
    const next = draftFromPreset(preset);
    setSelectedId(preset.id);
    setDraft(next);
    setBaseline(next);
    setSaveTarget("preset");
    setPresetName(preset.name);
    setVisibility(preset.visibility);
    setLocalError(null);
  }

  function requestClose() {
    if (pending) {
      return;
    }
    if (!draftsEqual(draft, baseline) && !window.confirm("Close without saving?")) {
      return;
    }
    onClose();
  }

  function save() {
    if (testrunFormHasEmptyParamName(draft.params)) {
      setLocalError("Parameter name couldn't be empty");
      return;
    }
    if (!draft.defaultBranch.trim()) {
      setLocalError("Default branch couldn't be empty");
      return;
    }
    setLocalError(null);
    if (saveTarget === "default") {
      onSaveDefault(draft);
      return;
    }
    if (!form.saved) {
      setLocalError("Save the default form first");
      return;
    }
    const name = presetName.trim();
    if (!name) {
      setLocalError("Preset name couldn't be empty");
      return;
    }
    if (visibility === "public" && !canAdmin) {
      setLocalError("Public presets are available to a project admin");
      return;
    }
    const current = presets.find((preset) => preset.id === selectedId);
    if (saveTarget === "preset" && current) {
      onSavePreset(current, draft, name, visibility);
      return;
    }
    onCreatePreset(draft, name, visibility);
  }

  function finishDrag() {
    dragFrom.current = null;
    setDraggingIndex(null);
    setDropIndex(null);
  }

  const selectedPreset = presets.find((preset) => preset.id === selectedId);

  return (
    <>
      <Dialog open={open} onClose={requestClose} maxWidth="lg" fullWidth PaperProps={{ sx: testrunDialogPaperSx }}>
        <DialogTitle>Configure testrun form</DialogTitle>
        <DialogContent sx={{ display: "flex", overflow: "hidden", pt: 1.5 }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ flex: 1, minHeight: 0, width: "100%" }}>
            <PresetList
              presets={presets}
              selectedId={selectedId}
              canFavorite
              resetKey={open}
              onSelectDefault={loadDefault}
              onSelectPreset={loadPreset}
              onToggleFavorite={onToggleFavorite}
            />
            <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0, overflowY: "auto", pt: 1, pr: 0.5 }}>
              <TextField
                size="small"
                label="Default branch"
                value={draft.defaultBranch}
                onChange={(event) => setDraft((current) => ({ ...current, defaultBranch: event.target.value }))}
                sx={{ maxWidth: 360 }}
              />
              <Typography variant="body2" color="text.secondary">
                Drag the handle to reorder. Readonly keeps the default. Muted hides the field from start.
              </Typography>
              {draft.params.length === 0 ? (
                <Typography color="text.secondary">No extra fields yet. Add a param to show it on the start form.</Typography>
              ) : null}
              {draft.params.map((param, index) => (
                <ConfigureParamCard
                  key={`param-${index}`}
                  param={param}
                  index={index}
                  dragging={draggingIndex === index}
                  dropTarget={dropIndex === index && draggingIndex !== index}
                  onChange={(patch) =>
                    setDraft((current) => ({ ...current, params: updateDraftParam(current.params, index, patch) }))
                  }
                  onRemove={() => setDraft((current) => ({ ...current, params: removeDraftParam(current.params, index) }))}
                  onDragStart={() => {
                    dragFrom.current = index;
                    setDraggingIndex(index);
                  }}
                  onDragEnd={finishDrag}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropIndex(index);
                  }}
                  onDrop={() => {
                    const from = dragFrom.current;
                    if (from == null) {
                      return;
                    }
                    setDraft((current) => ({
                      ...current,
                      params: moveTestrunFormParam(current.params, from, index),
                    }));
                    finishDrag();
                  }}
                />
              ))}
              <Stack direction="row">
                <Button
                  startIcon={<Plus size={16} aria-hidden />}
                  onClick={() => setDraft((current) => ({ ...current, params: addDraftParam(current.params) }))}
                >
                  Add param
                </Button>
              </Stack>
              {localError ? <DataError message={localError} /> : null}
              {error ? <DataError message={error} /> : null}
            </Stack>
          </Stack>
        </DialogContent>
        <ConfigureSaveBar
          saved={form.saved}
          canAdmin={canAdmin}
          saveTarget={saveTarget}
          selectedPreset={selectedPreset}
          presetName={presetName}
          visibility={visibility}
          onSaveTarget={setSaveTarget}
          onPresetName={setPresetName}
          onVisibility={setVisibility}
        />
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {selectedPreset ? (
            <Button color="error" onClick={() => setDeleting(selectedPreset)} disabled={pending}>
              Delete preset
            </Button>
          ) : null}
          <Stack sx={{ flex: 1 }} />
          <Button onClick={requestClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="contained" onClick={save} disabled={pending || (saveTarget === "default" && !canAdmin)}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        title="Delete preset"
        message={deleting ? `Delete preset “${deleting.name}”?` : ""}
        pending={pending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            onDeletePreset(deleting);
            setDeleting(null);
          }
        }}
      />
    </>
  );
}
