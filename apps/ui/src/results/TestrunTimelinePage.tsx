import { Button, Stack, Typography } from "@mui/material";
import { canViewProject } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";

import { fetchTestrunTimeline } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { TimelineChart } from "./TimelineChart";

export function TestrunTimelinePage({
  user,
  projectId,
  testRunId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  testRunId: string;
  onNavigate: (href: string) => void;
}) {
  const timeline = useQuery({
    queryKey: ["testrun-timeline", projectId, testRunId],
    queryFn: () => fetchTestrunTimeline(projectId, testRunId),
    retry: false,
  });
  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between">
        <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
          Timeline {testRunId}
        </Typography>
        <Button onClick={() => onNavigate(`/projects/${projectId}/runs/${testRunId}`)}>Back</Button>
      </Stack>
      {timeline.error ? <DataError message={timeline.error.message} /> : null}
      {timeline.data ? <TimelineChart timeline={timeline.data} /> : null}
    </Stack>
  );
}
