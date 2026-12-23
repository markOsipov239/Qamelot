import {
  Alert,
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
  testrunParamValueLimit,
  type TestrunForm,
  type TestrunFormPreset,
  type TestrunStartField,
} from "@qamelot/contracts";

import { draftFromForm, draftFromPreset, setStartFieldValue, startStateFromDraft, startStateFromRun, withSelectedTests } from "./formState";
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
  selectedTests,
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
  selectedTests?: readonly string[];
  onClose: () => void;
  onConfigure: (source: { kind: "default" } | { kind: "preset"; preset: TestrunFormPreset }) => void;
  onToggleFavorite: (preset: TestrunFormPreset) => void;
  onStart: (input: { branch: string; params: { name: string; value: string }[] }) => void;
}) {
  const [selectedId, setSelectedId] = useState<"default" | string>("default");
  const [branch, setBranch] = useState(form.defaultBranch);
  const [fields, setFields] = useState<TestrunStartField[]>(() => startStateFromDraft(draftFromForm(form)).fields);
  const configuredTestList = form.params.find((field) => field.role === "testList" && !field.muted);

  useEffect(() => {
    if (!open) {
      return;
    }
    setSelectedId("default");
    const next = seed ? startStateFromRun(form, seed) : startStateFromDraft(draftFromForm(form));
    setBranch(next.branch);
    setFields(withSelectedTests(next.fields, selectedTests, configuredTestList));
  }, [open, seed, selectedTests]);

  function applyDefault() {
    setSelectedId("default");
    const next = startStateFromDraft(draftFromForm(form));
    setBranch(next.branch);
    setFields(withSelectedTests(next.fields, selectedTests, configuredTestList));
  }

  function applyPreset(preset: TestrunFormPreset) {
    setSelectedId(preset.id);
    const next = startStateFromDraft(draftFromPreset(preset));
    setBranch(next.branch);
    setFields(withSelectedTests(next.fields, selectedTests, configuredTestList));
  }

  const selectedPreset = presets.find((preset) => preset.id === selectedId);
  const testListIndex = fields.findIndex((field) => field.name === configuredTestList?.name);
  const hasTestList = testListIndex >= 0;
  const selectionTooLong = Boolean(selectedTests?.length && (fields[testListIndex]?.value.length ?? 0) > testrunParamValueLimit);
  const selectionInvalid = Boolean(selectedTests?.length && (!hasTestList || selectionTooLong));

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
            {selectedTests?.length ? <Alert severity={selectionInvalid ? "warning" : "info"}>
              {selectionTooLong ? "Selected tests exceed the test list field limit." : !hasTestList
                ? "Configure an editable Test list parameter to start selected tests." : `${selectedTests.length} selected tests`}
            </Alert> : null}
            <Typography color="text.secondary">
              {selectedId === "default" ? "Default project form" : selectedPreset?.name}
            </Typography>
            <TestrunFormFields
              branch={branch}
              branches={branches}
              fields={fields}
              selectedTestListIndex={selectedTests?.length ? testListIndex : undefined}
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
          disabled={!canStart || pending || !branch.trim() || selectionInvalid}
          onClick={() => onStart({ branch: branch.trim(), params: startPayloadFromFields(fields) })}
        >
          Start
        </Button>
      </DialogActions>
    </Dialog>
  );
}
