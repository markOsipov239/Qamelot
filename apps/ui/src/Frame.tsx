import { Container, Paper, Typography } from "@mui/material";
import type { ReactNode } from "react";

import { headingGap, surfacePadding } from "./theme/theme";

export function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Container maxWidth="sm" sx={{ display: "grid", minHeight: "100vh", alignItems: "center" }}>
      <Paper sx={{ p: `${surfacePadding}px` }}>
        <Typography variant="h4" component="h1" sx={{ mb: `${headingGap}px` }}>
          {title}
        </Typography>
        {children}
      </Paper>
    </Container>
  );
}
