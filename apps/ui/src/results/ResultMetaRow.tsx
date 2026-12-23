import { Stack, Typography } from "@mui/material";

import { ResultDurationIcon, ResultRunnerIcon, ResultThreadIcon } from "./ResultMetaIcons";
import { formatResultDuration } from "./resultView";

export function ResultMetaRow({
  runner,
  thread,
  durationMs,
}: {
  runner: string;
  thread: string;
  durationMs: number | null;
}) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap" sx={{ color: "text.secondary" }}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <ResultRunnerIcon />
        <Typography variant="body2">{runner || "—"}</Typography>
      </Stack>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <ResultThreadIcon />
        <Typography variant="body2">{thread || "—"}</Typography>
      </Stack>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <ResultDurationIcon />
        <Typography variant="body2">{formatResultDuration(durationMs)}</Typography>
      </Stack>
    </Stack>
  );
}
