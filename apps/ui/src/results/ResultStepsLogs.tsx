import { Box, Typography } from "@mui/material";
import type { TestResultAttachment, TestResultStep } from "@qamelot/contracts";
import { useLayoutEffect, useRef, useState } from "react";

import { ResultLogPanel } from "./ResultLogPanel";
import { ResultSectionTitle } from "./ResultSectionHeader";
import { StepTree } from "./StepTree";
import { clampStepsPanelWidth, defaultStepsPanelWidth, stepsPanelWidthAfterDrag } from "./resultView";

export function ResultStepsLogs({
  steps,
  selectedStepId,
  onSelectStep,
  logs,
  projectId,
  selectedLogLine,
  onLogText,
  resetKey,
}: {
  steps: TestResultStep[];
  selectedStepId: string | null;
  onSelectStep: (step: TestResultStep) => void;
  logs: TestResultAttachment[];
  projectId: number;
  selectedLogLine: number | null;
  onLogText: (text: string) => void;
  resetKey: string;
}) {
  const splitRef = useRef<HTMLDivElement | null>(null);
  const stepsRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [neededWidth, setNeededWidth] = useState(160);
  const [manualWidth, setManualWidth] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const stepsWidth =
    containerWidth <= 0
      ? neededWidth
      : manualWidth == null
        ? defaultStepsPanelWidth(neededWidth, containerWidth)
        : clampStepsPanelWidth(manualWidth, containerWidth, false);

  useLayoutEffect(() => {
    setManualWidth(null);
  }, [resetKey]);

  useLayoutEffect(() => {
    const split = splitRef.current;
    if (!split) {
      return;
    }
    const observer = new ResizeObserver(() => {
      setContainerWidth(split.clientWidth);
      const pane = stepsRef.current;
      if (pane) {
        setNeededWidth(measureStepsNeededWidth(pane));
      }
    });
    observer.observe(split);
    setContainerWidth(split.clientWidth);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const pane = stepsRef.current;
    if (!pane) {
      return;
    }
    setNeededWidth(measureStepsNeededWidth(pane));
  }, [steps, resetKey, containerWidth]);

  function startResize(event: { clientX: number; preventDefault: () => void }) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = stepsWidth;
    const width = containerWidth || splitRef.current?.clientWidth || startWidth;
    setDragging(true);
    function onMove(moveEvent: MouseEvent) {
      setManualWidth(stepsPanelWidthAfterDrag(startWidth, startX, moveEvent.clientX, width));
    }
    function onUp() {
      setDragging(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  return (
    <Box
      ref={splitRef}
      sx={{
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        alignItems: "stretch",
        minWidth: 0,
        flex: 1,
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          width: { xs: "100%", md: stepsWidth },
          flexShrink: 0,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        <Box sx={{ mb: 0.5, flexShrink: 0 }}>
          <ResultSectionTitle>Steps</ResultSectionTitle>
        </Box>
        <Box
          ref={stepsRef}
          onClick={() => {
            requestAnimationFrame(() => {
              const pane = stepsRef.current;
              if (pane) {
                setNeededWidth(measureStepsNeededWidth(pane));
              }
            });
          }}
          sx={{ flex: 1, minHeight: 0, overflow: "auto" }}
        >
          <StepTree steps={steps} selectedId={selectedStepId} onSelect={onSelectStep} />
        </Box>
      </Box>
      <Box
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize steps"
        onMouseDown={startResize}
        sx={{
          display: { xs: "none", md: "block" },
          width: 4,
          mx: 0.5,
          cursor: "ew-resize",
          flexShrink: 0,
          bgcolor: dragging ? "primary.main" : "divider",
          opacity: dragging ? 0.7 : 0.45,
          "&:hover": { opacity: 0.8, bgcolor: "primary.main" },
        }}
      />
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ mb: 0.5, flexShrink: 0 }}>
          <ResultSectionTitle>Logs</ResultSectionTitle>
        </Box>
        {logs.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No logs
          </Typography>
        ) : (
          logs.map((file, index) => (
            <ResultLogPanel
              key={file.id}
              projectId={projectId}
              id={file.id}
              name={file.fileName}
              selectedLine={selectedLogLine}
              onText={index === 0 ? onLogText : undefined}
            />
          ))
        )}
      </Box>
    </Box>
  );
}

function measureStepsNeededWidth(pane: HTMLElement): number {
  const nodes = [pane, ...pane.querySelectorAll<HTMLElement>("*")];
  const rows = [...pane.querySelectorAll<HTMLElement>("[data-step-row]")];
  const previousWhiteSpace = nodes.map((node) => node.style.whiteSpace);
  const previousRowWidth = rows.map((row) => row.style.width);
  const previousWidth = pane.style.width;
  pane.style.width = "max-content";
  for (const node of nodes) {
    node.style.whiteSpace = "nowrap";
  }
  for (const row of rows) {
    row.style.width = "max-content";
  }
  const width = Math.ceil(pane.getBoundingClientRect().width);
  pane.style.width = previousWidth;
  nodes.forEach((node, index) => {
    node.style.whiteSpace = previousWhiteSpace[index] ?? "";
  });
  rows.forEach((row, index) => {
    row.style.width = previousRowWidth[index] ?? "";
  });
  return width;
}
