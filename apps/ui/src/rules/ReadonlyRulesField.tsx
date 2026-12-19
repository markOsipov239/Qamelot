import { TextField } from "@mui/material";

import { rulesTextareaSx } from "./rulesTextarea";

export function ReadonlyRulesField({
  label,
  helper,
  value,
  rows = 4,
}: {
  label: string;
  helper: string;
  value: string;
  rows?: number;
}) {
  return (
    <TextField
      label={label}
      helperText={helper}
      value={value}
      multiline
      rows={rows}
      slotProps={{
        htmlInput: { readOnly: true },
        input: { inputComponent: "textarea" },
      }}
      sx={rulesTextareaSx}
    />
  );
}
