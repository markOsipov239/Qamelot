import { Box, Stack, Typography } from "@mui/material";
import type { TestResultStep } from "@qamelot/contracts";
import { Check, ChevronRight, X } from "lucide-react";
import { useState } from "react";

import { ResultDurationIcon } from "./ResultMetaIcons";
import { resultStatusColor } from "./resultUi";
import { formatResultDuration } from "./resultView";

export function StepTree({
  steps,
  selectedId,
  onSelect,
}: {
  steps: TestResultStep[];
  selectedId?: string | null;
  onSelect: (step: TestResultStep) => void;
}) {
  if (steps.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No steps
      </Typography>
    );
  }
  return (
    <Stack spacing={0.75}>
      {steps.map((step) => (
        <StepNode key={`${step.id}-${step.name}`} step={step} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </Stack>
  );
}

function StepNode({
  step,
  selectedId,
  onSelect,
}: {
  step: TestResultStep;
  selectedId?: string | null;
  onSelect: (step: TestResultStep) => void;
}) {
  const children = step.steps ?? [];
  const failed = stepFailed(step);
  const [open, setOpen] = useState(failed);
  return (
    <Box>
      <Stack direction="row" alignItems="center" data-step-row="" sx={{ minWidth: 0, width: "100%", py: 0.35 }}>
        {children.length > 0 ? (
          <Box
            onClick={() => setOpen((value) => !value)}
            sx={{
              width: 18,
              height: 18,
              display: "grid",
              placeItems: "center",
              borderRadius: 0.5,
              cursor: "pointer",
              bgcolor: failed ? resultStatusColor.FAILURE : resultStatusColor.SUCCESS,
              color: "#121417",
              flexShrink: 0,
            }}
          >
            <ChevronRight size={14} style={{ transform: open ? "rotate(90deg)" : undefined }} />
          </Box>
        ) : failed ? (
          <Box sx={{ width: 18, height: 18, display: "grid", placeItems: "center", borderRadius: "50%", bgcolor: resultStatusColor.FAILURE, color: "#121417", flexShrink: 0 }}>
            <X size={12} />
          </Box>
        ) : (
          <Box sx={{ width: 18, height: 18, display: "grid", placeItems: "center", borderRadius: "50%", bgcolor: resultStatusColor.SUCCESS, color: "#121417", flexShrink: 0 }}>
            <Check size={12} />
          </Box>
        )}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            minWidth: 28,
            flexShrink: 0,
            ml: 1.25,
            mr: 0.25,
            height: 18,
            display: "flex",
            alignItems: "center",
            lineHeight: 1,
          }}
        >
          {step.id}
        </Typography>
        <Typography
          variant="body2"
          onClick={() => onSelect(step)}
          sx={{
            cursor: "pointer",
            flex: 1,
            minWidth: 0,
            pl: 0.25,
            pr: 0.5,
            whiteSpace: "normal",
            overflowWrap: "anywhere",
            bgcolor: selectedId === step.id ? "action.selected" : "transparent",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          {step.name}
        </Typography>
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: "auto", pl: 0.75, flexShrink: 0, color: "text.secondary" }}>
          <ResultDurationIcon size={12} />
          <Typography variant="caption" sx={{ lineHeight: 1 }}>
            {formatResultDuration(step.durationMs ?? 0)}
          </Typography>
        </Stack>
      </Stack>
      {open && children.length > 0 ? (
        <Box sx={{ pl: 2.25, mt: 0.5 }}>
          <StepTree steps={children} selectedId={selectedId} onSelect={onSelect} />
        </Box>
      ) : null}
    </Box>
  );
}

function stepFailed(step: TestResultStep): boolean {
  const value = (step.result ?? "").toLowerCase();
  if (value === "failed" || value === "failure" || value === "broken") {
    return true;
  }
  return (step.steps ?? []).some(stepFailed);
}
