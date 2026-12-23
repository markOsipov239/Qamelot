import assert from "node:assert/strict";
import test from "node:test";

import { timelineChartHeight, timelineChartOption } from "./timelineOption.ts";

const timeline = {
  startedAt: "2026-12-20T14:06:16.000Z",
  endedAt: "2026-12-20T14:06:18.000Z",
  threads: [
    {
      runner: "runner-a",
      thread: "Thread 0",
      startedAt: "2026-12-20T14:06:16.000Z",
      endedAt: "2026-12-20T14:06:18.000Z",
      attempts: [
        {
          resultId: "11111111-1111-4111-8111-111111111111",
          fullName: "tests/a.py::test_fail",
          testcaseId: "QD2",
          status: "FAILURE",
          attempt: 1,
          startedAt: "2026-12-20T14:06:16.000Z",
          endedAt: "2026-12-20T14:06:17.000Z",
          durationMs: 1000,
        },
        {
          resultId: "22222222-2222-4222-8222-222222222222",
          fullName: "tests/a.py::test_pass",
          testcaseId: "QD1",
          status: "SUCCESS",
          attempt: 1,
          startedAt: "2026-12-20T14:06:17.000Z",
          endedAt: "2026-12-20T14:06:18.000Z",
          durationMs: 1000,
        },
      ],
    },
  ],
};

test("timeline option keeps one lane per runner thread and both attempts", () => {
  const option = timelineChartOption(timeline);
  const yAxis = option.yAxis as { data: string[] };
  const series = option.series as { data: { name: string; status: string }[] }[];
  assert.deepEqual(yAxis.data, ["runner-a / Thread 0"]);
  assert.deepEqual(
    (timelineChartOption({
      ...timeline,
      threads: [{ ...timeline.threads[0]!, runner: "desktop-o997oen\\marko" }],
    }).yAxis as { data: string[] }).data,
    ["marko / Thread 0"],
  );
  assert.equal(series[0]?.data.length, 2);
  assert.equal(series[0]?.data[0]?.status, "FAILURE");
  assert.equal(series[0]?.data[1]?.name, "tests/a.py::test_pass");
});

test("timeline height grows with the number of threads", () => {
  assert.equal(timelineChartHeight(0), 160);
  assert.equal(timelineChartHeight(4), 192);
});
