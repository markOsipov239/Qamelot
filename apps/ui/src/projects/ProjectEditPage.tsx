import { Stack, Typography } from "@mui/material";
import { canAdminProject, type ProjectWrite } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { deleteProject, fetchProjects, saveProject } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyProject, ProjectForm } from "./ProjectForm";

export function ProjectEditPage({
  user,
  projectId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const project = projects.data?.find((item) => item.id === projectId);
  const [draft, setDraft] = useState<ProjectWrite>(emptyProject);

  useEffect(() => {
    if (project) {
      setDraft({
        name: project.name,
        description: project.description,
        avatar: project.avatar,
        rules: project.rules,
      });
    }
  }, [project]);

  const save = useMutation({
    mutationFn: () => saveProject({ ...draft, id: projectId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      onNavigate("/projects");
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteProject(projectId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      onNavigate("/projects");
    },
  });

  if (!canAdminProject(user.access, projectId)) {
    return <Typography>This page is available to a project admin.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        {project?.name ?? "Project"}
      </Typography>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {project ? (
        <ProjectForm
          value={draft}
          projectId={projectId}
          pending={save.isPending || remove.isPending}
          error={
            save.error instanceof Error
              ? save.error.message
              : remove.error instanceof Error
                ? remove.error.message
                : null
          }
          submitLabel="Save"
          onChange={setDraft}
          onSubmit={() => save.mutate()}
          onDelete={user.access.globalAdmin ? () => remove.mutate() : undefined}
        />
      ) : null}
    </Stack>
  );
}
