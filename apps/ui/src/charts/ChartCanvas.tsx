import { Box } from "@mui/material";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import { useEffect, useRef } from "react";

export function ChartCanvas({ option, height }: { option: EChartsOption; height: number }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) {
      return;
    }
    const chart = echarts.init(host.current, undefined, { renderer: "canvas" });
    chart.setOption(option, true);
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [option]);

  return <Box ref={host} sx={{ width: "100%", height }} />;
}
