import { Box, TextField, Typography } from "@mui/material";
import { useState, type ReactNode } from "react";

export function EditableBlockedField({
  value,
  disabled,
  multiline,
  display,
  onSave,
}: {
  value: string;
  disabled: boolean;
  multiline?: boolean;
  display?: ReactNode;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (disabled) {
    return <>{display ?? <Typography sx={{ whiteSpace: "pre-wrap" }}>{value}</Typography>}</>;
  }

  if (!editing) {
    return (
      <Box
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        sx={{ cursor: "text", minHeight: 32, width: "100%", display: "flex", alignItems: "center" }}
      >
        {display ?? <Typography sx={{ whiteSpace: "pre-wrap" }}>{value}</Typography>}
      </Box>
    );
  }

  return (
    <TextField
      value={draft}
      autoFocus
      size="small"
      fullWidth
      multiline={multiline}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        setEditing(false);
        if (draft !== value) {
          onSave(draft);
        }
      }}
    />
  );
}
