import type { Theme } from "@mui/material";

export const tableTileSx = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: 28,
  bgcolor: (theme: Theme) => (theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)"),
  border: "1px solid",
  borderColor: "divider",
  font: "inherit",
  "&:hover": {
    bgcolor: (theme: Theme) => (theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)"),
    textDecoration: "none",
  },
} as const;
