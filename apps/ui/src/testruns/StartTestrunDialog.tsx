import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { Play, Settings } from "lucide-react";
import { useEffect, useState } from "react";

import {
  startPayloadFromFields,
  type TestrunForm,
  type TestrunFormPreset,
  type TestrunStartField,
} from "@qamelot/contracts";

import { draftFromForm, draftFromPreset, setStartFieldValue, startStateFromDraft, startStateFromRun } from "./formState";
import { PresetList } from "./PresetList";
import { TestrunFormFields } from "./TestrunFormFields";
import { testrunDialogPaperSx, testrunStartDialogMaxWidth } from "./testrunUi";

export function StartTestrunDialog({
  open,
  form,
  presets,
  branches,
  blockedNames,
  canStart,
  canConfigure,
  pending,
  seed,
  onClose,
  onConfigure,
  onToggleFavorite,
  onStart,
}: {
  open: boolean;
  form: TestrunForm;
  presets: TestrunFormPreset[];
  branches: string[];
  blockedNames: string[];
  canStart: boolean;
  canConfigure: boolean;
  pending: boolean;
  seed?: { branch: string; params: { name: string; value: string }[] } | null;
  onClose: () => void;
  onConfigure: (source: { kind: "default" } | { kind: "preset"; preset: TestrunFormPreset }) => void;
  onToggleFavorite: (preset: TestrunFormPreset) => void;
  onStart: (input: { branch: string; params: { name: string; value: string }[] }) => void;
}) {
  const [selectedId, setSelectedId] = useState<"default" | string>("default");
  const [branch, setBranch] = useState(form.defaultBranch);
  const [fields, setFields] = useState<TestrunStartField[]>(() => startStateFromDraft(draftFromForm(form)).fields);

  useEffect(() => {
    if (!open) {
      return;
    }
    setSelectedId("default");
    const next = seed ? startStateFromRun(form, seed) : startStateFromDraft(draftFromForm(form));
    setBranch(next.branch);
    setFields(next.fields);
  }, [open, seed]);

  function applyDefault() {
    setSelectedId("default");
    const next = startStateFromDraft(draftFromForm(form));
    setBranch(next.branch);
    setFields(next.fields);
  }

  function applyPreset(preset: TestrunFormPreset) {
    setSelectedId(preset.id);
    const next = startStateFromDraft(draftFromPreset(preset));
    setBranch(next.branch);
    setFields(next.fields);
  }

  const selectedPreset = presets.find((preset) => preset.id === selectedId);

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: {
          ...testrunDialogPaperSx,
          maxWidth: testrunStartDialogMaxWidth,
          width: { xs: "calc(100% - 32px)", md: "calc(100% - 24px)" },
          m: { xs: 2, md: 1.5 },
        },
      }}
    >
      <DialogTitle>Start testrun</DialogTitle>
      <DialogContent sx={{ display: "flex", overflow: "hidden", pt: 1.5 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ flex: 1, minHeight: 0, width: "100%" }}>
          <PresetList
            presets={presets}
            selectedId={selectedId}
            canFavorite
            resetKey={open}
            onSelectDefault={applyDefault}
            onSelectPreset={applyPreset}
            onToggleFavorite={onToggleFavorite}
          />
          <Stack spacing={2} sx={{ flex: 1, minWidth: 0, overflowY: "auto", pt: 0.5, pr: 0.5 }}>
            <Typography color="text.secondary">
              {selectedId === "default" ? "Default project form" : selectedPreset?.name}
            </Typography>
            <TestrunFormFields
              branch={branch}
              branches={branches}
              fields={fields}
              blockedNames={blockedNames}
              disabled={!canStart || pending}
              onBranchChange={setBranch}
              onFieldChange={(index, value) => setFields((current) => setStartFieldValue(current, index, value))}
            />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {canConfigure ? (
          <Button
            startIcon={<Settings size={16} aria-hidden />}
            onClick={() =>
              onConfigure(selectedPreset ? { kind: "preset", preset: selectedPreset } : { kind: "default" })
            }
          >
            Configure
          </Button>
        ) : null}
        <Stack sx={{ flex: 1 }} />
        <Button onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          startIcon={<Play size={16} aria-hidden />}
          disabled={!canStart || pending || !branch.trim()}
          onClick={() => onStart({ branch: branch.trim(), params: startPayloadFromFields(fields) })}
        >
          Start
        </Button>
      </DialogActions>
    </Dialog>
  );
}
