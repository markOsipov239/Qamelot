import { Typography } from "@mui/material";
import type { TestrunTimeline } from "@qamelot/contracts";
import { useMemo } from "react";

import { ChartCanvas } from "../charts/ChartCanvas";
import { timelineChartHeight, timelineChartOption } from "../charts/timelineOption";

export function TimelineChart({ timeline }: { timeline: TestrunTimeline }) {
  const option = useMemo(() => timelineChartOption(timeline), [timeline]);
  if (timeline.threads.length === 0) {
    return <Typography color="text.secondary">No runner activity yet</Typography>;
  }
  return <ChartCanvas option={option} height={timelineChartHeight(timeline.threads.length)} />;
}
