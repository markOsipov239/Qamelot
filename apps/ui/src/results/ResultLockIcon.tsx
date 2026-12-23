import { Box } from "@mui/material";
import { Lock } from "lucide-react";

export function ResultLockIcon({ size = 14 }: { size?: number }) {
  return (
    <Box
      component="span"
      title="Qarantine"
      sx={{ display: "inline-flex", color: "text.secondary", flexShrink: 0, lineHeight: 0 }}
    >
      <Lock size={size} aria-label="Qarantine" />
    </Box>
  );
}
