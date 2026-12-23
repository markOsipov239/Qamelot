import { Stack, TextField, Typography } from "@mui/material";
import { canViewProject } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { fetchProjects, fetchTestStats } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { StatsHistoryPage } from "./StatsHistoryPage";
import { StatsTable } from "./StatsTable";
import {
  formatTestDuration,
  indexStatsRows,
  nextStatsSort,
  sortStatsRows,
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
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<StatsSort | null>(null);
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const stats = useQuery({
    queryKey: ["stats", projectId, search],
    queryFn: () => fetchTestStats(projectId, search),
    retry: false,
  });
  const rows = useMemo(() => sortStatsRows(indexStatsRows(stats.data?.rows ?? []), sort), [stats.data?.rows, sort]);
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
      {stats.data ? (
        <Typography color="text.secondary">
          {stats.data.uniqueTests} tests · {(stats.data.successRate * 100).toFixed(1)}% passed · avg{" "}
          {formatTestDuration(stats.data.avgDurationMs)} · avg {stats.data.avgAttempts.toFixed(2)} tries
        </Typography>
      ) : null}
      <TextField size="small" label="Search" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ maxWidth: 360 }} />
      {stats.error ? <DataError message={stats.error.message} /> : null}
      <StatsTable
        rows={rows}
        sort={sort}
        nowMs={nowMs}
        onSort={(field: StatsSortField) => setSort((current) => nextStatsSort(current, field))}
        onOpen={(row) => onNavigate(statsHistoryHref(projectId, row.testcaseId, row.fullName))}
      />
    </Stack>
  );
}
