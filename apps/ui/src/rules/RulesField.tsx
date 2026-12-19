import { Alert, Button, Stack, TextField } from "@mui/material";
import { ruleTextLimit } from "@qamelot/contracts";
import type { FormEvent } from "react";

import { rulesTextareaSx } from "./rulesTextarea";

export function RulesField({
  label,
  helper,
  value,
  pending,
  error,
  hideSubmit = false,
  onChange,
  onSubmit,
}: {
  label: string;
  helper: string;
  value: string;
  pending: boolean;
  error: string | null;
  hideSubmit?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <Stack
      component="form"
      spacing={1}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <TextField
        label={label}
        helperText={helper}
        value={value}
        multiline
        rows={4}
        onChange={(event) => onChange(event.target.value)}
        slotProps={{
          htmlInput: { maxLength: ruleTextLimit },
          input: { inputComponent: "textarea" },
        }}
        sx={rulesTextareaSx}
      />
      {error ? <Alert severity="error">{error}</Alert> : null}
      {hideSubmit ? null : (
        <Button type="submit" variant="contained" disabled={pending} sx={{ alignSelf: "flex-start" }}>
          Save
        </Button>
      )}
    </Stack>
  );
}
