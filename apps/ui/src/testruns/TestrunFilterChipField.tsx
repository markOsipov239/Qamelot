import { Chip, TextField } from "@mui/material";
import { X } from "lucide-react";

import { tokenChipColor } from "../chipColor.ts";
import { testrunFieldSurface } from "./testrunUi";

export function TestrunFilterChipField({
  label,
  value,
  chip,
  width,
  onChange,
  onCommit,
  onClearChip,
}: {
  label: string;
  value: string;
  chip: string;
  width: number;
  onChange: (value: string) => void;
  onCommit: () => void;
  onClearChip: () => void;
}) {
  const colors = chip ? tokenChipColor(chip) : null;

  return (
    <TextField
      size="small"
      label={label}
      value={chip ? "" : value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          onCommit();
        }
      }}
      InputProps={{
        readOnly: Boolean(chip),
        startAdornment:
          chip && colors ? (
            <Chip
              size="small"
              label={chip}
              onDelete={onClearChip}
              deleteIcon={<X size={14} aria-hidden />}
              sx={{ bgcolor: colors.bgcolor, color: colors.color, mr: 0.5 }}
            />
          ) : undefined,
      }}
      sx={{
        width,
        "& .MuiOutlinedInput-root": { bgcolor: testrunFieldSurface },
        "& .MuiOutlinedInput-input": chip ? { width: 0, minWidth: 0, p: 0 } : undefined,
      }}
    />
  );
}
