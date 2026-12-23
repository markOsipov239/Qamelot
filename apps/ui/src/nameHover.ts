export const nameHoverHighlightSx = {
  bgcolor: "transparent",
  "&:hover": {
    bgcolor: (theme: { palette: { mode: string } }) =>
      theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)",
  },
} as const;
