import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import type { TestrunFormPreset, TestrunStartWrite } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchBlockedTests, fetchTestrunBranches, fetchTestrunForm, fetchTestrunFormPresets, setTestrunFormPresetFavorite, startTestrun } from "../api";
import { useAlerts } from "../alerts/AlertProvider";
import { StartTestrunDialog } from "./StartTestrunDialog";

export function RunLaunchDialog({ projectId, open, seed, selectedTests, testRunId, onClose, onStarted }: {
  projectId: number; open: boolean; seed?: { branch: string; params: { name: string; value: string }[] } | null;
  testRunId?: string;
  selectedTests?: readonly string[]; onClose: () => void; onStarted: (id: string) => void;
}) {
  const client = useQueryClient();
  const { showAlert } = useAlerts();
  const form = useQuery({ queryKey: ["testrun-form", projectId], queryFn: () => fetchTestrunForm(projectId), enabled: open, retry: false });
  const presets = useQuery({ queryKey: ["testrun-form-presets", projectId], queryFn: () => fetchTestrunFormPresets(projectId), enabled: open, retry: false });
  const branches = useQuery({ queryKey: ["testrun-branches", projectId], queryFn: () => fetchTestrunBranches(projectId), enabled: open, retry: false });
  const blocked = useQuery({ queryKey: ["blocked-tests", projectId], queryFn: () => fetchBlockedTests(projectId), enabled: open, retry: false });
  const start = useMutation({
    mutationFn: (input: TestrunStartWrite) => startTestrun(projectId, { ...input, ...(testRunId ? { tmsRunId: testRunId } : {}) }),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: ["testruns", projectId] });
      showAlert("New testrun has started", "success");
      onStarted(result.testRunId);
    },
    onError: (error) => showAlert(error.message, "error"),
  });
  const favorite = useMutation({
    mutationFn: (preset: TestrunFormPreset) => setTestrunFormPresetFavorite(projectId, preset.id, !preset.favorite),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["testrun-form-presets", projectId] }); },
    onError: (error) => showAlert(error.message, "error"),
  });
  if (open && form.error) return <StartFormError message={form.error.message} onClose={onClose} />;
  if (open && !form.data) return <Dialog open onClose={onClose}><DialogTitle>Start testrun</DialogTitle>
    <DialogContent><CircularProgress size={24} aria-label="Loading start form" /></DialogContent>
    <DialogActions><Button onClick={onClose}>Cancel</Button></DialogActions></Dialog>;
  return form.data ? <StartTestrunDialog open={open} form={form.data} presets={presets.data ?? []} branches={branches.data ?? []}
    blockedNames={(blocked.data ?? []).map((item) => item.fullName)} canStart canConfigure={false} pending={start.isPending}
    seed={seed} selectedTests={selectedTests} onClose={onClose} onConfigure={() => {}} onToggleFavorite={(preset) => favorite.mutate(preset)}
    onStart={(input) => start.mutate(input)} /> : null;
}

function StartFormError({ message, onClose }: { message: string; onClose: () => void }) {
  return <Dialog open onClose={onClose}><DialogTitle>Start testrun</DialogTitle>
    <DialogContent><Alert severity="error">{message}</Alert></DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions></Dialog>;
}
