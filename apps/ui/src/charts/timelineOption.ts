import type { TestrunTimeline } from "@qamelot/contracts";
import type { EChartsOption } from "echarts";

import { resultStatusColor } from "../results/resultUi.ts";
import { themeColors } from "../theme/theme.ts";

export function timelineChartOption(timeline: TestrunTimeline): EChartsOption {
  const colors = themeColors();
  const categories = timeline.threads.map((thread) => `${shortRunner(thread.runner)} / ${thread.thread}`);
  const starts = timeline.threads.flatMap((thread) => thread.attempts.map((item) => Date.parse(item.startedAt)));
  const ends = timeline.threads.flatMap((thread) => thread.attempts.map((item) => Date.parse(item.endedAt)));
  const min = Math.min(...starts, Date.parse(timeline.startedAt ?? "") || Date.now());
  const max = Math.max(...ends, Date.parse(timeline.endedAt ?? "") || min + 1);

  return {
    backgroundColor: "transparent",
    tooltip: {
      formatter: (params: unknown) => {
        const item = params as { data?: { name?: string; status?: string; durationMs?: number } };
        if (!item.data?.name) {
          return "";
        }
        return `${item.data.name}<br/>${item.data.status} · ${item.data.durationMs ?? 0} ms`;
      },
    },
    grid: { left: 12, right: 20, top: 16, bottom: 28, containLabel: true },
    xAxis: {
      type: "time",
      min,
      max,
      axisLabel: { color: colors.textMuted },
      axisLine: { lineStyle: { color: colors.divider } },
      splitLine: { lineStyle: { color: colors.divider } },
    },
    yAxis: {
      type: "category",
      data: categories,
      inverse: true,
      axisLabel: { color: colors.text, width: 140, overflow: "truncate" },
      axisLine: { lineStyle: { color: colors.divider } },
    },
    series: [
      {
        type: "custom",
        renderItem: (_params, api) => {
          const category = api.value(0) as number;
          const start = api.coord([api.value(1), category]);
          const end = api.coord([api.value(2), category]);
          const height = Math.max(8, (api.size?.([0, 1]) as number[])[1] * 0.55);
          return {
            type: "rect",
            shape: {
              x: start[0],
              y: start[1] - height / 2,
              width: Math.max(2, end[0] - start[0]),
              height,
            },
            style: api.style(),
          };
        },
        encode: { x: [1, 2], y: 0 },
        data: timeline.threads.flatMap((thread, index) =>
          thread.attempts.map((attempt) => ({
            value: [index, Date.parse(attempt.startedAt), Date.parse(attempt.endedAt)],
            name: attempt.fullName,
            status: attempt.status,
            durationMs: attempt.durationMs,
            itemStyle: {
              color:
                attempt.status === "SUCCESS"
                  ? resultStatusColor.SUCCESS
                  : attempt.status === "SKIPPED"
                    ? resultStatusColor.SKIPPED
                    : attempt.status === "PROCESSING"
                      ? resultStatusColor.PROCESSING
                      : resultStatusColor.FAILURE,
            },
          })),
        ),
      },
    ],
  };
}

export function timelineChartHeight(threadCount: number): number {
  return Math.max(160, 48 + threadCount * 36);
}

function shortRunner(runner: string): string {
  const parts = runner.split(/[\\/]/).filter(Boolean);
  return parts.at(-1) || runner;
}
