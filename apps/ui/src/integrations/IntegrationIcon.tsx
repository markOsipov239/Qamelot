import { Box } from "@mui/material";
import type { IntegrationSystem } from "@qamelot/contracts";
import { Castle } from "lucide-react";

const marks: Record<IntegrationSystem, { bg: string; fg: string; text: string }> = {
  github: { bg: "#24292f", fg: "#ffffff", text: "GH" },
  gitlab: { bg: "#fc6d26", fg: "#ffffff", text: "GL" },
  teamcity: { bg: "#000000", fg: "#ffffff", text: "TC" },
  allure: { bg: "#1aa34d", fg: "#ffffff", text: "Al" },
  qase: { bg: "#1e54c5", fg: "#ffffff", text: "Qa" },
  testrail: { bg: "#65c179", fg: "#102016", text: "TR" },
  testit: { bg: "#7b61ff", fg: "#ffffff", text: "TI" },
  qamelot: { bg: "#3d4a5c", fg: "#e8eaed", text: "" },
  jira: { bg: "#2684ff", fg: "#ffffff", text: "Ji" },
  asana: { bg: "#fc636b", fg: "#ffffff", text: "As" },
  slack: { bg: "#4a154b", fg: "#ffffff", text: "Sl" },
};

export function IntegrationIcon({ system, size = 28 }: { system: IntegrationSystem; size?: number }) {
  const mark = marks[system];
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: 1,
        bgcolor: mark.bg,
        color: mark.fg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.38,
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {system === "qamelot" ? <Castle size={Math.round(size * 0.62)} fill="currentColor" /> : mark.text}
    </Box>
  );
}
