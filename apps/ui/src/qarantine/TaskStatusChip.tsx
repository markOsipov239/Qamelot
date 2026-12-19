import { Chip } from "@mui/material";
import type { TaskStatus } from "@qamelot/contracts";

import { taskStatusColors, taskStatusLabel } from "./qarantineView";

export function TaskStatusChip({ status }: { status: TaskStatus | undefined }) {
  const colors = taskStatusColors(status);
  return (
    <Chip
      size="small"
      label={taskStatusLabel(status)}
      sx={{
        bgcolor: colors.bg,
        color: colors.fg,
        fontWeight: 700,
        "& .MuiChip-label": { px: 0.75 },
      }}
    />
  );
}
