import { Box } from "@mui/material";
import type { ReactNode } from "react";

import { tableTileSx } from "./tableTile";

export function HistoryPanel({
  children,
  href,
  onNavigate,
}: {
  children: ReactNode;
  href: string | null;
  onNavigate: (href: string) => void;
}) {
  const external = Boolean(href?.startsWith("http"));
  return (
    <Box
      component={href ? "a" : "span"}
      href={href ?? undefined}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      onClick={(event) => {
        if (!href || external) {
          return;
        }
        event.preventDefault();
        onNavigate(href);
      }}
      sx={{
        ...tableTileSx,
        px: 1,
        borderRadius: 1,
        color: "text.primary",
        textDecoration: "none",
        cursor: href ? "pointer" : "default",
        width: "fit-content",
        maxWidth: "100%",
        wordBreak: "break-all",
      }}
    >
      {children}
    </Box>
  );
}
