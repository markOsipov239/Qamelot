import { Stack, Typography } from "@mui/material";
import type { TestHistory } from "@qamelot/contracts";
import { CalendarCheck, CalendarClock, Percent, RotateCcw, Timer } from "lucide-react";

import { formatTestDuration } from "./statsView";

export function StatsHistorySummary({ summary }: { summary: TestHistory["summary"] }) {
  const date = (value: string | null) => value ? new Date(value).toLocaleString() : "—";
  const metrics = [
    { icon: Percent, label: `Success rate ${(summary.successRate * 100).toFixed(1)}%` },
    { icon: RotateCcw, label: `Avg tries ${summary.avgAttempts.toFixed(2)}` },
    { icon: Timer, label: `Avg duration ${formatTestDuration(summary.avgDurationMs)}` },
    { icon: CalendarCheck, label: `Last success ${date(summary.lastSuccessAt)}` },
    { icon: CalendarClock, label: `Last run ${date(summary.lastRunAt)}` },
    { icon: CalendarClock, label: `${summary.runs} runs` },
  ];
  return <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" color="text.secondary">
    {metrics.map(({ icon: Icon, label }) => <Stack key={label} direction="row" spacing={0.75} alignItems="center">
      <Icon size={16} aria-hidden />
      <Typography variant="body2" color="inherit">{label}</Typography>
    </Stack>)}
  </Stack>;
}
