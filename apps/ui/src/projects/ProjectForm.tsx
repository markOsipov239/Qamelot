import { Alert, Box, Stack, TextField } from "@mui/material";
import type { ReactNode } from "react";
import {
  defaultTestcaseFieldSections,
  ruleTextLimit,
  type ProjectWrite,
} from "@qamelot/contracts";

import { AvatarField } from "../avatar/AvatarField";
import { rulesTextareaSx } from "../rules/rulesTextarea";
import { TestcaseFieldSettings } from "./TestcaseFieldSettings";

export const emptyProject: ProjectWrite = {
  name: "", description: "", avatar: "", rules: "", autoTestExportEnabled: false,
  autoTestExportFields: ["title", "steps", "automationStatus", "automatedTestName"],
  testcaseFieldSections: defaultTestcaseFieldSections.map((section) => ({ ...section })),
  testcaseCustomFields: [],
  testcaseTeamOptions: [],
  testcaseTagOptions: [],
};

export function ProjectForm({
  value,
  pending,
  error,
  projectId,
  onChange,
  groupSettingsSections = false,
  beforeTestcaseSettings,
  afterTestcaseSettings,
}: {
  value: ProjectWrite;
  pending: boolean;
  error: string | null;
  projectId?: number;
  onChange: (value: ProjectWrite) => void;
  groupSettingsSections?: boolean;
  beforeTestcaseSettings?: ReactNode;
  afterTestcaseSettings?: ReactNode;
}) {
  const testcaseSettings = <TestcaseFieldSettings
    sections={value.testcaseFieldSections}
    fields={value.testcaseCustomFields}
    teamOptions={value.testcaseTeamOptions}
    tagOptions={value.testcaseTagOptions}
    autoTestExportEnabled={value.autoTestExportEnabled}
    autoTestExportFields={value.autoTestExportFields}
    onAutoTestExportEnabledChange={(autoTestExportEnabled) => onChange({ ...value, autoTestExportEnabled })}
    onAutoTestExportFieldsChange={(autoTestExportFields) => onChange({ ...value, autoTestExportFields })}
    disabled={pending}
    showTopBorder={!groupSettingsSections}
    onChange={(testcaseFieldSections, testcaseCustomFields, testcaseTeamOptions, testcaseTagOptions) => onChange({
      ...value, testcaseFieldSections, testcaseCustomFields, testcaseTeamOptions, testcaseTagOptions,
    })}
  />;

  return (
    <Stack spacing={1.5}>
      <AvatarField
        name={value.name}
        avatar={value.avatar}
        pending={pending}
        trailing={projectId != null ? `Project ID: ${projectId}` : undefined}
        onChange={(avatar) => onChange({ ...value, avatar })}
      />
      <TextField
        label="Name"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <TextField
        label="Description"
        value={value.description}
        multiline
        minRows={3}
        onChange={(event) => onChange({ ...value, description: event.target.value })}
        slotProps={{ input: { inputComponent: "textarea" } }}
        sx={rulesTextareaSx}
      />
      <TextField
        label="Project rules"
        helperText="These rules apply when the chat is opened from this project. Up to 2000 characters."
        value={value.rules}
        multiline
        rows={4}
        onChange={(event) => onChange({ ...value, rules: event.target.value })}
        slotProps={{
          htmlInput: { maxLength: ruleTextLimit },
          input: { inputComponent: "textarea" },
        }}
        sx={rulesTextareaSx}
      />
      {groupSettingsSections ? (
        <Box sx={{ borderTop: 1, borderBottom: 1, borderColor: "divider" }}>
          {beforeTestcaseSettings}
          {testcaseSettings}
          {afterTestcaseSettings}
        </Box>
      ) : <>{beforeTestcaseSettings}{testcaseSettings}{afterTestcaseSettings}</>}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
