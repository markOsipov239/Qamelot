import { Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { canViewProject } from "@qamelot/contracts";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { FlaskConical, Percent, RotateCcw, Timer, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { fetchProjects, fetchTestStats } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { StatsHistoryPage } from "./StatsHistoryPage";
import { StatsTable } from "./StatsTable";
import { StatsPeriodPicker } from "./StatsPeriodPicker";
import { lastThirtyDays, periodBounds, type DatePeriod } from "./statsPeriod";
import {
  formatTestDuration,
  nextStatsSort,
  statsHistoryHref,
  type StatsSort,
  type StatsSortField,
} from "./statsView";

export function StatsPage({
  user,
  projectId,
  testcaseId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  testcaseId?: string;
  onNavigate: (href: string) => void;
}) {
  if (testcaseId) {
    return <StatsHistoryPage user={user} projectId={projectId} testId={testcaseId} onNavigate={onNavigate} />;
  }
  return <StatsTablePage user={user} projectId={projectId} onNavigate={onNavigate} />;
}

function StatsTablePage({
  user,
  projectId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  onNavigate: (href: string) => void;
}) {
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchDraft.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);
  const [sort, setSort] = useState<StatsSort | null>(null);
  const [period, setPeriod] = useState<DatePeriod | null>(lastThirtyDays);
  function clearFilters() {
    setSearchDraft("");
    setSearch("");
    setPeriod(null);
    setSort(null);
  }
  const bounds = useMemo(() => period ? periodBounds(period) : {}, [period]);
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const stats = useInfiniteQuery({
    queryKey: ["stats", projectId, search, sort, period],
    queryFn: ({ pageParam }) => fetchTestStats(projectId, search, {
      skip: pageParam, sort: sort?.field, direction: sort ? (sort.ascending ? "asc" : "desc") : undefined, ...bounds,
    }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, offset) => last.hasMore && last.rows.length > 0 ? offset + last.rows.length : undefined,
    retry: false,
  });
  const rows = useMemo(() => stats.data?.pages.flatMap((page) => page.rows) ?? [], [stats.data]);
  const summary = stats.data?.pages[0];
  const nowMs = Date.now();

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  const project = projects.data?.find((item) => item.id === projectId);

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Stats
      </Typography>
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {summary ? (
        <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" color="text.secondary">
          {[
            { icon: FlaskConical, label: `${summary.uniqueTests} tests` },
            { icon: Percent, label: `Avg success rate ${(summary.successRate * 100).toFixed(1)}%` },
            { icon: Timer, label: `Avg duration ${formatTestDuration(summary.avgDurationMs)}` },
            { icon: RotateCcw, label: `Avg tries ${summary.avgAttempts.toFixed(2)}` },
          ].map(({ icon: Icon, label }) => <Stack key={label} direction="row" spacing={0.75} alignItems="center">
            <Icon size={16} aria-hidden />
            <Typography variant="body2" color="inherit">{label}</Typography>
          </Stack>)}
        </Stack>
      ) : null}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
        <TextField size="small" label="Search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)}
          sx={{ maxWidth: 360, "& .search-clear": { opacity: 0 },
            "&:hover .search-clear, &:focus-within .search-clear": { opacity: 1 },
            "@media (hover: none)": { "& .search-clear": { opacity: 1 } } }}
          slotProps={{ input: { endAdornment: searchDraft ? <InputAdornment position="end">
            <IconButton className="search-clear" size="small" aria-label="Clear search" onMouseDown={(event) => event.preventDefault()}
              onClick={() => { setSearchDraft(""); setSearch(""); }}><X size={16} /></IconButton>
          </InputAdornment> : undefined } }} />
        <StatsPeriodPicker value={period} onChange={setPeriod} />
        <Button endIcon={<X size={16} />} onClick={clearFilters}>Clear</Button>
      </Stack>
      {stats.error ? <DataError message={stats.error.message} /> : null}
      <StatsTable
        rows={rows}
        sort={sort}
        nowMs={nowMs}
        onSort={(field: StatsSortField) => setSort((current) => nextStatsSort(current, field))}
        onOpen={(row) => onNavigate(statsHistoryHref(projectId, row.testcaseId, row.fullName))}
      />
      {stats.hasNextPage ? (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 1 }}>
          <Typography variant="body2" color="text.secondary">{rows.length}/{summary?.uniqueTests}</Typography>
          <Button disabled={stats.isFetching} onClick={() => void stats.fetchNextPage()}>
            {stats.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </Box>
      ) : null}
    </Stack>
  );
}
