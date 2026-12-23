import { Box } from "@mui/material";

import { tableTileSx } from "../qarantine/tableTile";

export function TestcaseIdChip({
  testcaseId,
  href,
  onNavigate,
}: {
  testcaseId: string;
  href: string | null;
  onNavigate?: (href: string) => void;
}) {
  if (!testcaseId) {
    return null;
  }
  return (
    <Box
      component={href ? "a" : "span"}
      href={href ?? undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (href && onNavigate) {
          event.preventDefault();
          onNavigate(href);
        }
      }}
      sx={{
        ...tableTileSx,
        px: 1,
        borderRadius: "4px",
        color: href ? "primary.main" : "text.primary",
        textDecoration: "none",
        cursor: href ? "pointer" : "default",
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      {testcaseId}
    </Box>
  );
}
