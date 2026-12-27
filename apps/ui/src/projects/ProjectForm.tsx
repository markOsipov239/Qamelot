import { Alert, Checkbox, FormControlLabel, FormGroup, Stack, Switch, TextField, Typography } from "@mui/material";
import {
  defaultTestcaseFieldSections,
  projectAutoTestExportFieldLabels,
  projectAutoTestExportFields,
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
}: {
  value: ProjectWrite;
  pending: boolean;
  error: string | null;
  projectId?: number;
  onChange: (value: ProjectWrite) => void;
}) {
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
      <Stack spacing={0.75} sx={{ pt: 1 }}>
        <FormControlLabel
          control={<Switch checked={value.autoTestExportEnabled} onChange={(_, checked) => onChange({ ...value, autoTestExportEnabled: checked })} />}
          label="Sync successful automated test results to test cases"
        />
        <Typography variant="body2" color="text.secondary">
          Choose which test case fields an automated test may replace when it passes.
        </Typography>
        <FormGroup sx={{ pl: 2 }}>
          {projectAutoTestExportFields.map((field) => (
            <FormControlLabel key={field} control={<Checkbox size="small" checked={value.autoTestExportFields.includes(field)}
              onChange={(_, checked) => onChange({
                ...value,
                autoTestExportFields: checked
                  ? [...value.autoTestExportFields, field]
                  : value.autoTestExportFields.filter((item) => item !== field),
              })} />}
              label={projectAutoTestExportFieldLabels[field]} />
          ))}
        </FormGroup>
      </Stack>
      <TestcaseFieldSettings
        sections={value.testcaseFieldSections}
        fields={value.testcaseCustomFields}
        teamOptions={value.testcaseTeamOptions}
        tagOptions={value.testcaseTagOptions}
        disabled={pending}
        onChange={(testcaseFieldSections, testcaseCustomFields, testcaseTeamOptions, testcaseTagOptions) => onChange({
          ...value, testcaseFieldSections, testcaseCustomFields, testcaseTeamOptions, testcaseTagOptions,
        })}
      />
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
