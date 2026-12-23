import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
} from "@mui/material";

import { DateDaysCell } from "./DateDaysCell";
import { SuccessRateCell } from "./SuccessRateCell";
import {
  formatTestDuration,
  type IndexedStatsRow,
  type StatsSort,
  type StatsSortField,
} from "./statsView";

const columns: { field: StatsSortField; label: string }[] = [
  { field: "index", label: "№" },
  { field: "test", label: "Test" },
  { field: "avgTries", label: "Avg tries" },
  { field: "avgDuration", label: "Avg Duration" },
  { field: "successRate", label: "Success Rate" },
  { field: "lastRun", label: "Last run" },
  { field: "lastSuccess", label: "Last success" },
];

export function StatsTable({
  rows,
  sort,
  nowMs,
  onSort,
  onOpen,
}: {
  rows: IndexedStatsRow[];
  sort: StatsSort | null;
  nowMs: number;
  onSort: (field: StatsSortField) => void;
  onOpen: (row: IndexedStatsRow) => void;
}) {
  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 860 }}>
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell
                key={column.field}
                sortDirection={sort?.field === column.field ? (sort.ascending ? "asc" : "desc") : false}
                sx={{ whiteSpace: "nowrap" }}
              >
                <TableSortLabel
                  active={sort?.field === column.field}
                  direction={sort?.field === column.field && !sort.ascending ? "desc" : "asc"}
                  onClick={() => onSort(column.field)}
                >
                  {column.label}
                </TableSortLabel>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, position) => (
            <TableRow key={row.fullName} hover sx={{ cursor: "pointer" }} onClick={() => onOpen(row)}>
              <TableCell>{position + 1}</TableCell>
              <TableCell>{row.shortName}</TableCell>
              <TableCell>{row.avgAttempts.toFixed(2)}</TableCell>
              <TableCell>{formatTestDuration(row.avgDurationMs)}</TableCell>
              <TableCell>
                <SuccessRateCell successRuns={row.successRuns} runs={row.runs} successRate={row.successRate} />
              </TableCell>
              <TableCell>
                <DateDaysCell value={row.lastRunAt} nowMs={nowMs} />
              </TableCell>
              <TableCell>
                <DateDaysCell value={row.lastSuccessAt} nowMs={nowMs} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
