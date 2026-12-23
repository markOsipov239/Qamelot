import { Box, Collapse, Stack, Typography } from "@mui/material";
import type { TestResultRetry } from "@qamelot/contracts";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { ResultSectionTitle } from "./ResultSectionHeader";
import { resultStatusColor, resultStatusLabel } from "./resultUi";

export function StatusHistoryPanel({ retry }: { retry: TestResultRetry }) {
  const [open, setOpen] = useState(false);
  return (
    <Box>
      <Stack
        direction="row"
        spacing={0.5}
        alignItems="center"
        onClick={() => setOpen((value) => !value)}
        sx={{ cursor: "pointer", width: "fit-content" }}
      >
        <ChevronRight
          size={16}
          aria-hidden
          style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 0.1s linear" }}
        />
        <ResultSectionTitle>Status history</ResultSectionTitle>
      </Stack>
      <Collapse in={open}>
        <Stack spacing={0.4} sx={{ mt: 0.5, ml: 2.5 }}>
          {retry.history.map((item, index) => (
            <Stack key={`${item.at}-${index}`} direction="row" spacing={1} alignItems="center">
              <Typography variant="caption" color="text.secondary">
                {formatStamp(item.at)}
              </Typography>
              <Typography variant="caption" sx={{ color: resultStatusColor[item.status], fontWeight: 700 }}>
                {resultStatusLabel(item.status)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {item.runner} / {item.thread}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
}

function formatStamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}
