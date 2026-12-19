import { Box, Stack, Typography } from "@mui/material";
import type { LogLine } from "@qamelot/contracts";

import { formatLogDate } from "./formatLogDate";
import { formatLogMessage } from "./formatLogMessage";

const levelColor = {
  error: "error.main",
  warn: "warning.main",
  info: "info.main",
} as const;

const wrapText = {
  minWidth: 0,
  maxWidth: "100%",
  overflowWrap: "anywhere",
  wordBreak: "break-word",
} as const;

export function LogsTable({ lines }: { lines: LogLine[] }) {
  return (
    <Stack spacing={1.5} sx={{ minWidth: 0, maxWidth: "100%" }}>
      {lines.map((line) => (
        <Box
          key={`${line.line}-${line.at}`}
          sx={{ minWidth: 0, maxWidth: "100%", pb: 1.5, borderBottom: 1, borderColor: "divider" }}
        >
          <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" alignItems="baseline">
            <Typography
              variant="body2"
              sx={{
                ...wrapText,
                width: "3ch",
                flexShrink: 0,
                textAlign: "right",
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {line.line}
            </Typography>
            <Typography variant="body2" sx={{ ...wrapText, width: "19ch", flexShrink: 0, whiteSpace: "nowrap" }}>
              {formatLogDate(line.at)}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                ...wrapText,
                width: "5ch",
                flexShrink: 0,
                whiteSpace: "nowrap",
                color: levelColor[line.level],
                fontWeight: 700,
              }}
            >
              {line.level.toUpperCase()}
            </Typography>
            <Typography variant="body2" sx={{ ...wrapText, flexShrink: 0, whiteSpace: "nowrap" }}>
              {line.traceId}
            </Typography>
          </Stack>
          <Box
            component="pre"
            sx={{
              ...wrapText,
              m: 0,
              mt: 0.75,
              ml: "3ch",
              maxWidth: "calc(100% - 3ch)",
              p: 1,
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              whiteSpace: "pre-wrap",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              fontSize: "0.8125rem",
            }}
          >
            {formatLogMessage(line.message)}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}
