import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import type { DatabaseQueryResult } from "@qamelot/contracts";

import { databaseCellText, formatDatabaseCell } from "./formatDatabaseCell";

const wrapText = {
  overflowWrap: "anywhere",
  wordBreak: "break-word",
  whiteSpace: "pre-wrap",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  fontSize: "0.8125rem",
} as const;

export function DatabaseResults({ result }: { result: DatabaseQueryResult | null }) {
  return (
    <Box
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        minHeight: 160,
        overflow: "auto",
      }}
    >
      <Typography variant="subtitle2" sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: "divider" }}>
        Results
      </Typography>
      {!result ? (
        <Typography variant="body2" sx={{ px: 1.5, py: 1.5, color: "text.secondary" }}>
          Run a query to see rows.
        </Typography>
      ) : result.columns.length === 0 ? (
        <Typography variant="body2" sx={{ px: 1.5, py: 1.5 }}>
          {result.command || "OK"} · {result.rowCount} {result.rowCount === 1 ? "row" : "rows"}
        </Typography>
      ) : (
        <>
          {result.truncated ? (
            <Typography variant="body2" sx={{ px: 1.5, py: 1, color: "text.secondary" }}>
              Showing first {result.rows.length} of {result.rowCount} rows.
            </Typography>
          ) : null}
          <Table size="small" sx={{ minWidth: 480 }}>
            <TableHead>
              <TableRow>
                {result.columns.map((column) => (
                  <TableCell key={column} sx={wrapText}>
                    {column}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {result.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={result.columns.length} sx={{ color: "text.secondary" }}>
                    No rows
                  </TableCell>
                </TableRow>
              ) : (
                result.rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {result.columns.map((column, columnIndex) => (
                      <TableCell
                        key={`${rowIndex}-${column}`}
                        title={databaseCellText(row[columnIndex])}
                        sx={wrapText}
                      >
                        {formatDatabaseCell(row[columnIndex])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </>
      )}
    </Box>
  );
}
