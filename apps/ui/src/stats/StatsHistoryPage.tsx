import { Button, Stack, Typography } from "@mui/material";
import { ChevronLeft } from "lucide-react";
import { canViewProject } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";

import { fetchProjects, fetchTestHistory, fetchTestStats } from "../api";
import { DataError } from "../DataError";
import { resultStatusColor } from "../results/resultUi";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { formatTestDuration, statsRowMatchesId } from "./statsView";

export function StatsHistoryPage({
  user,
  projectId,
  testId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  testId: string;
  onNavigate: (href: string) => void;
}) {
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const stats = useQuery({
    queryKey: ["stats", projectId, testId],
    queryFn: () => fetchTestStats(projectId, testId),
    retry: false,
  });
  const row = stats.data?.rows.find((item) => statsRowMatchesId(item, testId));
  const history = useQuery({
    queryKey: ["stats-history", projectId, row?.fullName],
    queryFn: () => fetchTestHistory(projectId, row!.fullName),
    enabled: Boolean(row?.fullName),
    retry: false,
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  const project = projects.data?.find((item) => item.id === projectId);

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
          {row ? `${row.testcaseId ? `${row.testcaseId} · ` : ""}${row.shortName}` : "Stats"}
        </Typography>
        <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(`/projects/${projectId}/stats`)}>Back</Button>
      </Stack>
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {stats.error ? <DataError message={stats.error.message} /> : null}
      {history.error ? <DataError message={history.error.message} /> : null}
      {stats.data && !row ? <DataError message="Test not found" /> : null}
      {row ? (
        <Typography variant="body2" color="text.secondary">
          {row.fullName}
        </Typography>
      ) : null}
      {history.data ? (
        <Stack spacing={0.5}>
          <Typography variant="subtitle2">History</Typography>
          {history.data.items.length === 0 ? (
            <Typography color="text.secondary">No runs yet</Typography>
          ) : (
            history.data.items.map((item) => (
              <Button
                key={item.resultId}
                sx={{ justifyContent: "flex-start" }}
                onClick={() => onNavigate(`/projects/${projectId}/runs/${item.testRunId}`)}
              >
                <Typography
                  component="span"
                  sx={{ color: resultStatusColor[item.status as keyof typeof resultStatusColor] ?? "text.primary" }}
                >
                  {item.testRunId} · {item.status} · {item.attempts} {item.attempts === 1 ? "try" : "tries"}
                  {item.durationMs != null ? ` · ${formatTestDuration(item.durationMs)}` : ""}
                </Typography>
              </Button>
            ))
          )}
        </Stack>
      ) : null}
    </Stack>
  );
}
