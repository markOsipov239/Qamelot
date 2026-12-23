import { Stack } from "@mui/material";
import type { QaResolution } from "@qamelot/contracts";
import { Bug, Check, EyeOff, Settings, Wrench } from "lucide-react";

import { resultResolutionLabel } from "./resultUi";

const resolutionIcons = {
  Unreviewed: EyeOff,
  PassedLocally: Check,
  BrokenTest: Wrench,
  EnvironmentProblem: Settings,
  Bug,
} as const;

export function ResultResolutionLabel({ resolution }: { resolution: QaResolution }) {
  const Icon = resolutionIcons[resolution];
  return (
    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
      <Icon size={14} aria-hidden />
      <span>{resultResolutionLabel(resolution)}</span>
    </Stack>
  );
}
