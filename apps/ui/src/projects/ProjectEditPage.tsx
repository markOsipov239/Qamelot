import { Box, Button, Stack, Typography } from "@mui/material";
import { canAdminProject, type ProjectWrite } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  deleteProject,
  fetchIntegrations,
  fetchProjectIntegrations,
  fetchProjects,
  saveProject,
  saveProjectIntegration,
} from "../api";
import { DeleteButton } from "../confirm/DeleteButton";
import { DataError } from "../DataError";
import { ProjectIntegrations } from "../integrations/ProjectIntegrations";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ProjectAccessPage } from "./ProjectAccessPage";
import { emptyProject, ProjectForm } from "./ProjectForm";
import { ProjectSettingsSection } from "./ProjectSettingsSection";
import {
  addedIdsFromBound,
  draftsFromBound,
  integrationsToSave,
  missingProjectIntegrationFields,
} from "./projectIntegrationDrafts";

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
  const catalog = useQuery({ queryKey: ["integrations"], queryFn: fetchIntegrations, retry: false });
  const bound = useQuery({
    queryKey: ["project-integrations", projectId],
    queryFn: () => fetchProjectIntegrations(projectId),
    retry: false,
  });
  const project = projects.data?.find((item) => item.id === projectId);
  const [draft, setDraft] = useState<ProjectWrite>(emptyProject);
  const [integrationDrafts, setIntegrationDrafts] = useState<Record<string, Record<string, string>>>({});
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [draftsReady, setDraftsReady] = useState(false);
  const [accessExpanded, setAccessExpanded] = useState(false);

  useEffect(() => {
    if (project) {
      setDraft({
        name: project.name,
        description: project.description,
        avatar: project.avatar,
        rules: project.rules,
        autoTestExportEnabled: project.autoTestExportEnabled,
        autoTestExportFields: project.autoTestExportFields,
        testcaseFieldSections: project.testcaseFieldSections,
        testcaseCustomFields: project.testcaseCustomFields,
        testcaseTeamOptions: project.testcaseTeamOptions,
        testcaseTagOptions: project.testcaseTagOptions,
      });
    }
  }, [project]);

  useEffect(() => {
    if (!draftsReady && catalog.data && bound.data) {
      setIntegrationDrafts(draftsFromBound(catalog.data, bound.data));
      setAddedIds(addedIdsFromBound(bound.data));
      setDraftsReady(true);
    }
  }, [bound.data, catalog.data, draftsReady]);

  const save = useMutation({
    mutationFn: async () => {
      const missing = missingProjectIntegrationFields(catalog.data ?? [], addedIds, integrationDrafts);
      if (missing.length > 0) {
        throw new Error(`Missing ${missing.join(", ")}`);
      }
      await saveProject({ ...draft, id: projectId });
      const items = integrationsToSave(catalog.data ?? [], addedIds, integrationDrafts);
      for (const item of items) {
        await saveProjectIntegration(projectId, item.integrationId, item.config);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["project-integrations", projectId] });
      onNavigate(`/projects/${projectId}`);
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

  const pending = save.isPending || remove.isPending;
  const accessSection = (
    <ProjectSettingsSection title="Access" expanded={accessExpanded} onChange={setAccessExpanded}>
      <ProjectAccessPage embedded user={user} projectId={projectId} onNavigate={onNavigate} />
    </ProjectSettingsSection>
  );
  const integrationsSection = (
    <ProjectIntegrations
      projectId={projectId}
      catalog={catalog.data ?? []}
      bound={bound.data ?? []}
      addedIds={addedIds}
      drafts={integrationDrafts}
      catalogError={catalog.error instanceof Error ? catalog.error.message : null}
      boundError={bound.error instanceof Error ? bound.error.message : null}
      pending={pending}
      onDrafts={setIntegrationDrafts}
      onAdd={(integrationId) => {
        setAddedIds((current) => (current.includes(integrationId) ? current : [...current, integrationId]));
        setIntegrationDrafts((current) => ({ ...current, [integrationId]: current[integrationId] ?? {} }));
      }}
      onRemoved={(integrationId) => {
        setAddedIds((current) => current.filter((id) => id !== integrationId));
        setIntegrationDrafts((current) => {
          const next = { ...current };
          delete next[integrationId];
          return next;
        });
        void queryClient.invalidateQueries({ queryKey: ["project-integrations", projectId] });
      }}
    />
  );

  return (
    <Stack spacing={2} sx={{ width: "100%", maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        {project?.name ?? "Project"}
      </Typography>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {project ? (
        <>
          <ProjectForm
            value={draft}
            projectId={projectId}
            pending={pending}
            groupSettingsSections
            beforeTestcaseSettings={accessSection}
            afterTestcaseSettings={integrationsSection}
            error={
              save.error instanceof Error
                ? save.error.message
                : remove.error instanceof Error
                  ? remove.error.message
                  : null
            }
            onChange={setDraft}
          />
          <Stack direction="row" spacing={1} alignItems="center">
            <Button disabled={pending} onClick={() => onNavigate(`/projects/${projectId}`)}>
              Cancel
            </Button>
            {user.access.globalAdmin ? (
              <DeleteButton
                disabled={pending}
                label="Delete project"
                title="Delete project"
                message={`Delete ${project.name}? This cannot be undone.`}
                onConfirm={() => remove.mutate()}
              />
            ) : null}
            <Box sx={{ flex: 1 }} />
            <Button
              variant="contained"
              disabled={pending || draft.name.trim().length === 0}
              onClick={() => save.mutate()}
            >
              Save
            </Button>
          </Stack>
        </>
      ) : null}
    </Stack>
  );
}
