import { Box, Typography } from "@mui/material";

import { successRatePercent } from "./statsView";

export function SuccessRateCell({
  successRuns,
  runs,
  successRate,
}: {
  successRuns: number;
  runs: number;
  successRate: number;
}) {
  const percent = successRatePercent(successRate);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", width: 120 }}>
      <Box sx={{ display: "flex", width: "100%" }}>
        <Typography variant="caption" color="text.secondary">
          {successRuns}/{runs}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <Typography variant="caption">{percent}%</Typography>
      </Box>
      <Box sx={{ display: "flex", width: "100%", height: 4, mt: 0.4 }}>
        <Box sx={{ bgcolor: "#81c995", height: "100%", width: `${percent}%` }} />
        <Box sx={{ bgcolor: "#f28b82", height: "100%", width: `${100 - percent}%` }} />
      </Box>
    </Box>
  );
}
