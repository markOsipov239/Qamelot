import { Stack, Typography } from "@mui/material";
import { canViewProject } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";

import { fetchProjects } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";

export function ProjectOverviewPage({
  user,
  projectId,
}: {
  user: AppUser;
  projectId: number;
}) {
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const project = projects.data?.find((item) => item.id === projectId);

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        {project?.name ?? "Overview"}
      </Typography>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
    </Stack>
  );
}
