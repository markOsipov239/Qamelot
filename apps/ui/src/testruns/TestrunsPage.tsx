import { Button, Stack, Typography } from "@mui/material";
import { Play, Settings } from "lucide-react";
import { canActInProject, canAdminProject, canViewProject, type Testrun } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  createTestrunFormPreset,
  deleteTestrunFormPreset,
  fetchBlockedTests,
  fetchProjects,
  fetchTestrunBranches,
  fetchTestrunForm,
  fetchTestrunFormPresets,
  saveTestrunForm,
  setTestrunFormPresetFavorite,
  startTestrun,
  updateTestrunFormPreset,
} from "../api";
import { useAlerts } from "../alerts/AlertProvider";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ConfigureTestrunFormDialog } from "./ConfigureTestrunFormDialog";
import type { TestrunFormDraft } from "./formState";
import { StartTestrunDialog } from "./StartTestrunDialog";
import { TestrunList } from "./TestrunList.tsx";

export function TestrunsPage({
  user,
  projectId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlerts();
  const [starting, setStarting] = useState(false);
  const [configuring, setConfiguring] = useState(false);
  const [configurePresetId, setConfigurePresetId] = useState<string | null>(null);
  const [configureError, setConfigureError] = useState<string | null>(null);
  const [rerunSeed, setRerunSeed] = useState<{ branch: string; params: { name: string; value: string }[] } | null>(null);

  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const form = useQuery({
    queryKey: ["testrun-form", projectId],
    queryFn: () => fetchTestrunForm(projectId),
    retry: false,
  });
  const presets = useQuery({
    queryKey: ["testrun-form-presets", projectId],
    queryFn: () => fetchTestrunFormPresets(projectId),
    retry: false,
  });
  const branches = useQuery({
    queryKey: ["testrun-branches", projectId],
    queryFn: () => fetchTestrunBranches(projectId),
    retry: false,
  });
  const blocked = useQuery({
    queryKey: ["blocked-tests", projectId],
    queryFn: () => fetchBlockedTests(projectId),
    retry: false,
  });

  const canView = canViewProject(user.access, projectId);
  const canStart = canActInProject(user.access, projectId);
  const canAdmin = canAdminProject(user.access, projectId);
  const canConfigure = canStart;
  const project = projects.data?.find((item) => item.id === projectId);

  async function refreshForm() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["testrun-form", projectId] }),
      queryClient.invalidateQueries({ queryKey: ["testrun-form-presets", projectId] }),
    ]);
  }

  const start = useMutation({
    mutationFn: (input: { branch: string; params: { name: string; value: string }[] }) => startTestrun(projectId, input),
    onSuccess: async () => {
      showAlert("New testrun has started", "success");
      setStarting(false);
      setRerunSeed(null);
      await queryClient.invalidateQueries({ queryKey: ["testruns", projectId] });
    },
    onError: async () => {
      showAlert("Failed to start new testrun", "error");
      await queryClient.invalidateQueries({ queryKey: ["testruns", projectId] });
    },
  });

  const saveDefault = useMutation({
    mutationFn: (draft: TestrunFormDraft) => saveTestrunForm(projectId, draft),
    onSuccess: async () => {
      setConfigureError(null);
      await refreshForm();
      setConfiguring(false);
    },
    onError: (error: Error) => setConfigureError(error.message),
  });

  const savePreset = useMutation({
    mutationFn: (input: {
      presetId?: string;
      draft: TestrunFormDraft;
      name: string;
      visibility: "public" | "personal";
    }) =>
      input.presetId
        ? updateTestrunFormPreset(projectId, input.presetId, {
            name: input.name,
            visibility: input.visibility,
            defaultBranch: input.draft.defaultBranch,
            params: input.draft.params,
          })
        : createTestrunFormPreset(projectId, {
            name: input.name,
            visibility: input.visibility,
            defaultBranch: input.draft.defaultBranch,
            params: input.draft.params,
          }),
    onSuccess: async () => {
      setConfigureError(null);
      await refreshForm();
      setConfiguring(false);
    },
    onError: (error: Error) => setConfigureError(error.message),
  });

  const removePreset = useMutation({
    mutationFn: (presetId: string) => deleteTestrunFormPreset(projectId, presetId),
    onSuccess: async () => {
      setConfigureError(null);
      await refreshForm();
    },
    onError: (error: Error) => setConfigureError(error.message),
  });

  const favorite = useMutation({
    mutationFn: ({ presetId, next }: { presetId: string; next: boolean }) =>
      setTestrunFormPresetFavorite(projectId, presetId, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["testrun-form-presets", projectId] });
    },
  });

  if (!canView) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" sx={{ mb: `${headingGap}px` }}>
        <Typography variant="h5" component="h1">
          Testruns
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: 2 }}>
          {canConfigure ? (
            <Button
              size="small"
              startIcon={<Settings size={16} aria-hidden />}
              onClick={() => {
                setConfigureError(null);
                setConfigurePresetId(null);
                setConfiguring(true);
              }}
            >
              Configure
            </Button>
          ) : null}
          {canStart ? (
            <Button
              size="small"
              variant="contained"
              startIcon={<Play size={16} aria-hidden />}
              onClick={() => {
                setRerunSeed(null);
                setStarting(true);
              }}
            >
              Start
            </Button>
          ) : null}
        </Stack>
      </Stack>
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {form.error ? <DataError message={form.error.message} /> : null}
      {form.data ? (
        <StartTestrunDialog
          open={starting}
          form={form.data}
          presets={presets.data ?? []}
          branches={branches.data ?? []}
          blockedNames={(blocked.data ?? []).map((test) => test.fullName)}
          canStart={canStart}
          canConfigure={canConfigure}
          pending={start.isPending}
          seed={rerunSeed}
          onClose={() => {
            setStarting(false);
            setRerunSeed(null);
          }}
          onConfigure={(source) => {
            setConfigureError(null);
            setConfigurePresetId(source.kind === "preset" ? source.preset.id : null);
            setStarting(false);
            setConfiguring(true);
          }}
          onToggleFavorite={(preset) => favorite.mutate({ presetId: preset.id, next: !preset.favorite })}
          onStart={(input) => start.mutate(input)}
        />
      ) : null}
      <TestrunList
        projectId={projectId}
        canAct={canStart}
        canDelete={canAdmin}
        onOpen={(run) => onNavigate(`/projects/${projectId}/runs/${run.id}`)}
        onRerun={(run: Testrun) => {
          setRerunSeed({ branch: run.branch, params: run.params });
          setStarting(true);
        }}
      />
      {form.data ? (
        <ConfigureTestrunFormDialog
          open={configuring}
          form={form.data}
          presets={presets.data ?? []}
          canAdmin={canAdmin}
          pending={saveDefault.isPending || savePreset.isPending || removePreset.isPending}
          error={configureError}
          initialPresetId={configurePresetId}
          onClose={() => setConfiguring(false)}
          onToggleFavorite={(preset) => favorite.mutate({ presetId: preset.id, next: !preset.favorite })}
          onSaveDefault={(draft) => saveDefault.mutate(draft)}
          onSavePreset={(preset, draft, name, visibility) =>
            savePreset.mutate({ presetId: preset.id, draft, name, visibility })
          }
          onCreatePreset={(draft, name, visibility) => savePreset.mutate({ draft, name, visibility })}
          onDeletePreset={(preset) => removePreset.mutate(preset.id)}
        />
      ) : null}
    </Stack>
  );
}
