import { Stack, Typography } from "@mui/material";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export const resultSectionTitleSx = { fontSize: 15, fontWeight: 600 } as const;

export function ResultSectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography variant="subtitle2" sx={resultSectionTitleSx}>
      {children}
    </Typography>
  );
}

export function ResultSectionHeader({
  title,
  open,
  onToggle,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Stack
      direction="row"
      spacing={0.5}
      alignItems="center"
      onClick={onToggle}
      sx={{ cursor: "pointer", width: "fit-content" }}
    >
      <ResultSectionTitle>{title}</ResultSectionTitle>
      <ChevronRight
        size={16}
        aria-hidden
        style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 0.1s linear" }}
      />
    </Stack>
  );
}
