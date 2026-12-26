import { Chip, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import type { TestHistory, TestResultStatus } from "@qamelot/contracts";

import { resultStatusColor, resultStatusLabel } from "../results/resultUi";
import { formatTestDuration } from "./statsView";

type HistoryItem = TestHistory["items"][number];

function HistoryMessage({ message }: { message: string }) {
  if (!message) return <Typography color="text.secondary">—</Typography>;
  if (message.length <= 160 && !message.includes("\n")) return <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{message}</Typography>;
  return <details>
    <summary style={{ cursor: "pointer" }}>{message.slice(0, 120).replace(/\s+/g, " ")}…</summary>
    <Typography component="pre" variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit" }}>{message}</Typography>
  </details>;
}

export function StatsHistoryTable({ items, projectId, onNavigate }: {
  items: HistoryItem[]; projectId: number; onNavigate: (href: string) => void;
}) {
  if (!items.length) return <Typography color="text.secondary">No runs match the selected filters.</Typography>;
  return <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}>
    <Table size="small" sx={{ minWidth: 850 }} aria-label="Test run history">
      <TableHead><TableRow>
        {["№", "Status", "Testrun", "Tries", "Duration", "Message", "Date"].map((label) => <TableCell key={label}>{label}</TableCell>)}
      </TableRow></TableHead>
      <TableBody>{items.map((item, index) => {
        const status = item.status as TestResultStatus;
        const href = `/projects/${projectId}/runs/${encodeURIComponent(item.testRunId)}?result=${encodeURIComponent(item.resultId)}`;
        return <TableRow key={item.resultId} hover>
          <TableCell sx={{ color: "text.secondary" }}>{index + 1}</TableCell>
          <TableCell><Chip size="small" label={resultStatusColor[status] ? resultStatusLabel(status) : item.status}
            sx={{ bgcolor: resultStatusColor[status] ?? "action.selected", color: "#121417" }} /></TableCell>
          <TableCell>
            <Link href={href} underline="hover" onClick={(event) => {
              if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onNavigate(href); }
            }}>{item.testRunId}</Link>
            <Typography variant="caption" color="text.secondary" display="block">{[item.branch, item.environment].filter(Boolean).join(" · ")}</Typography>
          </TableCell>
          <TableCell>{item.attempts}</TableCell>
          <TableCell>{item.durationMs == null ? "—" : formatTestDuration(item.durationMs)}</TableCell>
          <TableCell sx={{ maxWidth: 480 }}><HistoryMessage message={item.message} /></TableCell>
          <TableCell sx={{ whiteSpace: "nowrap" }}>{item.endedAt ? new Date(item.endedAt).toLocaleString() : "—"}</TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>
  </TableContainer>;
}
