import { Button, Stack, Typography } from "@mui/material";
import type { ProjectWrite } from "@qamelot/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { saveProject } from "../api";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { emptyProject, ProjectForm } from "./ProjectForm";

export function ProjectCreatePage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ProjectWrite>(emptyProject);
  const save = useMutation({
    mutationFn: () => saveProject(draft),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      onNavigate("/projects");
    },
  });

  if (!user.access.globalAdmin) {
    return <Typography>This page is available to a global admin.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        New project
      </Typography>
      <ProjectForm
        value={draft}
        pending={save.isPending}
        error={save.error instanceof Error ? save.error.message : null}
        onChange={setDraft}
      />
      <Button
        variant="contained"
        disabled={save.isPending || draft.name.trim().length === 0}
        onClick={() => save.mutate()}
        sx={{ alignSelf: "flex-start" }}
      >
        Save
      </Button>
    </Stack>
  );
}
