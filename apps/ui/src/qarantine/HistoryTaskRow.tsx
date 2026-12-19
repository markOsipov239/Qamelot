import { Box, Stack, Typography } from "@mui/material";
import type { TaskStatus } from "@qamelot/contracts";

import { TaskStatusChip } from "./TaskStatusChip";

export function HistoryTaskRow({
  task,
  issueUrl,
  status,
}: {
  task: string;
  issueUrl: string | null;
  status: TaskStatus | undefined;
}) {
  function openTask() {
    if (issueUrl) {
      window.open(issueUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <Box
      onClick={openTask}
      sx={{
        cursor: issueUrl ? "pointer" : "default",
        px: 1,
        py: 0.5,
        borderRadius: 1,
        "&:hover": issueUrl
          ? {
              bgcolor: (theme) =>
                theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
            }
          : undefined,
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography fontWeight={600}>{task}</Typography>
        <TaskStatusChip status={status} />
      </Stack>
      <Typography>{status?.title || "—"}</Typography>
    </Box>
  );
}
