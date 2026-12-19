import { Stack, Switch, Typography } from "@mui/material";

export function HistoryNameSwitch({
  showFullName,
  onShowFullNameChange,
}: {
  showFullName: boolean;
  onShowFullNameChange: (value: boolean) => void;
}) {
  return (
    <Stack direction="row" spacing={0.5} alignItems="center">
      <Switch
        size="small"
        checked={showFullName}
        onChange={(event) => onShowFullNameChange(event.target.checked)}
        inputProps={{ "aria-label": showFullName ? "Full name" : "Short name" }}
      />
      <Typography variant="body2">{showFullName ? "Full name" : "Short name"}</Typography>
    </Stack>
  );
}
