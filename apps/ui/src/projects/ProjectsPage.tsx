import { Box, Button, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { fetchProjects } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ProjectAvatar } from "./ProjectAvatar";

export function ProjectsPage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Projects
      </Typography>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data?.map((project) => (
        <Box
          key={project.id}
          onClick={() => onNavigate(`/projects/${project.id}`)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 1,
            py: 0.75,
            borderRadius: 1,
            cursor: "pointer",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <ProjectAvatar name={project.name} avatar={project.avatar} />
          <Typography sx={{ flex: 1 }}>{project.name}</Typography>
        </Box>
      ))}
      {user.access.globalAdmin ? (
        <Button
          size="small"
          variant="contained"
          startIcon={<Plus size={16} aria-hidden />}
          onClick={() => onNavigate("/projects/new")}
          sx={{ alignSelf: "flex-start", mt: 2 }}
        >
          Add new project
        </Button>
      ) : null}
    </Stack>
  );
}
