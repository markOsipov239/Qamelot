import { Alert, Stack, TextField } from "@mui/material";
import { ruleTextLimit, type ProjectWrite } from "@qamelot/contracts";

import { AvatarField } from "../avatar/AvatarField";
import { rulesTextareaSx } from "../rules/rulesTextarea";

export const emptyProject: ProjectWrite = { name: "", description: "", avatar: "", rules: "" };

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
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
