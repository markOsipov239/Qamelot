import type { QaResolution, TestResultStatus } from "@qamelot/contracts";

export const resultStatusColor: Record<TestResultStatus, string> = {
  WAITING: "#9aa0a6",
  PROCESSING: "#8ab4f8",
  SUCCESS: "#81c995",
  FAILURE: "#f28b82",
  SKIPPED: "#fdd663",
};

export function resultStatusLabel(status: TestResultStatus): string {
  if (status === "WAITING") return "Waiting";
  if (status === "PROCESSING") return "Processing";
  if (status === "SUCCESS") return "Passed";
  if (status === "FAILURE") return "Failed";
  return "Skipped";
}

export function resultResolutionLabel(resolution: QaResolution): string {
  if (resolution === "PassedLocally") return "Passed locally";
  if (resolution === "BrokenTest") return "Broken test";
  if (resolution === "EnvironmentProblem") return "Environment problem";
  return resolution;
}
