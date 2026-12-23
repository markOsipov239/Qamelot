import { Stack, Typography } from "@mui/material";

import { daysAgo, daysAgoLabel, formatStatsDate } from "./statsView";

export function DateDaysCell({ value, nowMs }: { value: string | null; nowMs: number }) {
  if (!value) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  const days = daysAgo(value, nowMs);
  return (
    <Stack direction="row" spacing={1} alignItems="baseline" sx={{ whiteSpace: "nowrap" }}>
      <Typography variant="body2">{formatStatsDate(value)}</Typography>
      {days != null ? (
        <Typography variant="caption" color="text.secondary">
          {daysAgoLabel(days)}
        </Typography>
      ) : null}
    </Stack>
  );
}
