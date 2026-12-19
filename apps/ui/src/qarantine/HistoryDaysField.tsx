import { TextField } from "@mui/material";

import { parseHistoryDays } from "./historySearch";

export function HistoryDaysField({
  days,
  onDaysChange,
}: {
  days: number;
  onDaysChange: (days: number) => void;
}) {
  return (
    <TextField
      label="Days"
      type="number"
      value={days}
      onChange={(event) => onDaysChange(parseHistoryDays(event.target.value))}
      inputProps={{ min: 1, "aria-label": "Days" }}
      sx={{ width: 112 }}
    />
  );
}
