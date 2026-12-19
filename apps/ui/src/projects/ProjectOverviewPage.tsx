import { Stack, Typography } from "@mui/material";
import { canAdminProject, canViewProject } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";

import { fetchProjects } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ProjectAvatar } from "./ProjectAvatar";
import { ProjectSettingsButton } from "./ProjectSettingsButton";

export function ProjectOverviewPage({
  user,
  projectId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  onNavigate: (href: string) => void;
}) {
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const project = projects.data?.find((item) => item.id === projectId);

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Stack spacing={1} sx={{ mb: `${headingGap}px` }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          {project ? <ProjectAvatar name={project.name} avatar={project.avatar} size={48} /> : null}
          <Typography variant="h5" component="h1">
            {project?.name ?? "Overview"}
          </Typography>
          {project && canAdminProject(user.access, projectId) ? (
            <ProjectSettingsButton
              projectName={project.name}
              onOpen={() => onNavigate(`/projects/${projectId}/edit`)}
            />
          ) : null}
        </Stack>
        {project ? (
          <Typography color="text.secondary">projectId: {project.id}</Typography>
        ) : null}
        {project?.description ? (
          <Typography sx={{ whiteSpace: "pre-wrap" }}>{project.description}</Typography>
        ) : null}
      </Stack>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
    </Stack>
  );
}
