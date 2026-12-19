import { Typography } from "@mui/material";

import { headingGap } from "./theme/theme";

export function HeadingPage({ title }: { title: string }) {
  return (
    <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
      {title}
    </Typography>
  );
}
