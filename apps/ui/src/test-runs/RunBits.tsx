import { Box, IconButton, Link, Stack, Tooltip, Typography } from "@mui/material";
import { testRunStatuses, type TestRunStatus, type TestRunSummary } from "@qamelot/contracts";
import { Circle, CircleCheck, CircleDashed, CircleMinus, CircleX, Link2, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { useAlerts } from "../alerts/AlertProvider";

export const statusInfo = {
  passed: { title: "Passed", color: "success.main", Icon: CircleCheck },
  failed: { title: "Failed", color: "error.main", Icon: CircleX },
  unstable: { title: "Unstable", color: "warning.main", Icon: TriangleAlert },
  skipped: { title: "Skipped", color: "secondary.main", Icon: CircleMinus },
  pending: { title: "Pending", color: "text.secondary", Icon: CircleDashed },
};

export function Status({ value, compact }: { value: TestRunStatus; compact?: boolean }) {
  const { Icon, title, color } = statusInfo[value];
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color, flexShrink: 0, fontSize: 14 }}>
      <Icon size={16} aria-label={compact ? title : undefined} />{!compact && title}
    </Box>
  );
}

export function Progress({ counts }: Pick<TestRunSummary, "counts">) {
  const total = testRunStatuses.reduce((sum, status) => sum + counts[status], 0);
  const completed = total - counts.pending;
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0, fontVariantNumeric: "tabular-nums" }}>
      <Stack direction="row" useFlexGap alignItems="center" flexWrap="wrap" gap={1.5}>
        <Typography variant="body2" fontWeight={600}>{completed} / {total} completed</Typography>
        {testRunStatuses.filter((status) => counts[status] > 0).map((status) => (
          <Stack key={status} direction="row" spacing={0.5} alignItems="center" color="text.secondary">
            <Box component={Circle} size={8} fill="currentColor" sx={{ color: statusInfo[status].color }} />
            <Typography variant="caption">{counts[status]} {statusInfo[status].title.toLowerCase()}</Typography>
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" role="progressbar" aria-label="Test cases completed"
        aria-valuenow={completed} aria-valuemax={total} aria-valuemin={0}
        sx={{ height: 6, overflow: "hidden", borderRadius: 2, bgcolor: "divider" }}>
        {testRunStatuses.filter((s) => s !== "pending" && counts[s]).map((s) => (
          <Box key={s} sx={{ width: `${100 * counts[s] / total}%`, bgcolor: statusInfo[s].color }} />
        ))}
      </Stack>
    </Stack>
  );
}

export function CopyLink({ path, label }: { path: string; label: string }) {
  const { showAlert } = useAlerts();
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      showAlert("Link copied", "success");
    } catch {
      showAlert("Unable to copy the link. Check clipboard permissions.", "error");
    }
  }
  return (
    <Tooltip title={label}>
      <IconButton size="small" aria-label={label} onClick={copy}><Link2 size={17} /></IconButton>
    </Tooltip>
  );
}

export function LocalLink({ href, onNavigate, children }: {
  href: string; onNavigate: (href: string) => void; children: ReactNode;
}) {
  return (
    <Link href={href} underline="hover" sx={{ overflowWrap: "anywhere" }} onClick={(event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      onNavigate(href);
    }}>{children}</Link>
  );
}
