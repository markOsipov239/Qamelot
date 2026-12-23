import { Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { canViewProject } from "@qamelot/contracts";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronLeft, X } from "lucide-react";
import { useMemo, useState } from "react";

import { fetchTestHistory } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { StatsHistorySummary } from "./StatsHistorySummary";
import { StatsHistoryTable } from "./StatsHistoryTable";
import { StatsPeriodPicker } from "./StatsPeriodPicker";
import { periodBounds, type DatePeriod } from "./statsPeriod";

export function StatsHistoryPage({ user, projectId, testId, onNavigate }: {
  user: AppUser;
  projectId: number;
  testId: string;
  onNavigate: (href: string) => void;
}) {
  const [period, setPeriod] = useState<DatePeriod | null>(null);
  const [branch, setBranch] = useState("");
  const [environment, setEnvironment] = useState("");
  const bounds = useMemo(() => period ? periodBounds(period) : {}, [period]);
  const history = useInfiniteQuery({
    queryKey: ["test-history", projectId, testId, period, branch, environment],
    queryFn: ({ pageParam }) => fetchTestHistory(projectId, testId, { ...bounds, branch, environment, skip: pageParam, limit: 100 }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, offset) => last.hasMore ? offset + last.items.length : undefined,
    enabled: canViewProject(user.access, projectId),
    retry: false,
  });
  const first = history.data?.pages[0];
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];

  if (!canViewProject(user.access, projectId)) return <Typography>This page is available to a project member.</Typography>;

  return <Stack spacing={2}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px`, overflowWrap: "anywhere" }}>
        {first ? `${first.testcaseId ? `${first.testcaseId} · ` : ""}${first.fullName}` : `Test history · ${testId}`}
      </Typography>
      <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(`/projects/${projectId}/stats`)}>Back</Button>
    </Stack>
    {first ? <StatsHistorySummary summary={first.summary} /> : null}
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} useFlexGap flexWrap="wrap">
      <StatsPeriodPicker value={period} onChange={setPeriod} />
      <TextField select size="small" label="Branch" value={branch} onChange={(event) => setBranch(event.target.value)} sx={{ minWidth: 150 }}>
        <MenuItem value="">All branches</MenuItem>
        {(first?.branches ?? []).map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Environment" value={environment} onChange={(event) => setEnvironment(event.target.value)} sx={{ minWidth: 150 }}>
        <MenuItem value="">All environments</MenuItem>
        {(first?.environments ?? []).map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      <Button endIcon={<X size={16} />} onClick={() => { setPeriod(null); setBranch(""); setEnvironment(""); }}>Clear</Button>
    </Stack>
    {history.isLoading ? <Typography color="text.secondary">Loading history…</Typography> : null}
    {history.error ? <DataError message={history.error.message} /> : null}
    {first ? <StatsHistoryTable items={items} projectId={projectId} onNavigate={onNavigate} /> : null}
    {history.hasNextPage ? <Stack direction="row" justifyContent="center" alignItems="center" spacing={1}>
      <Typography color="text.secondary" variant="body2">{items.length}/{first?.summary.runs}</Typography>
      <Button disabled={history.isFetching} onClick={() => void history.fetchNextPage()}>
        {history.isFetchingNextPage ? "Loading…" : "Load more"}
      </Button>
    </Stack> : null}
  </Stack>;
}
