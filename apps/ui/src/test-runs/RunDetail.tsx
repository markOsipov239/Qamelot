import { Box, Button, Chip, IconButton, LinearProgress, Stack, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import { canActInProject, canAdminProject, canEditTms } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ListChecks, LockKeyhole, Pencil, Rocket, Trash2, UnlockKeyhole } from "lucide-react";
import { useState } from "react";

import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import { deleteTestRun, getTestRun, updateTestRun } from "./api";
import { CopyLink, Progress } from "./RunBits";
import { RunEditor } from "./RunEditor";
import { RunLaunches } from "./RunLaunches";
import { RunResults } from "./RunResults";
import type { RunPageProps } from "./TestRunsPage";

export function RunDetail({ user, projectId, runId, search, onNavigate }: RunPageProps & { runId: string }) {
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const index = `/projects/${projectId}/test-runs`;
  const path = `${index}/${runId}`;
  const params = new URLSearchParams(search);
  const result = params.get("result");
  const launches = params.get("view") === "launches";
  const canEdit = canEditTms(user.access, projectId);
  const canDelete = canAdminProject(user.access, projectId);
  const queryKey = ["test-runs", projectId, runId];
  const query = useQuery({
    queryKey,
    queryFn: () => getTestRun(projectId, runId),
    retry: false,
    refetchInterval: (q) => {
      const current = q.state.data;
      if (!current || current.closed) return false;
      return current.launches.some((launch) => launch.status === "PROCESSING" || launch.status === "CREATED") ? 5000 : 30_000;
    },
  });
  const run = query.data;

  const close = useMutation({
    mutationFn: (closed: boolean) => updateTestRun(projectId, runId, { closed }),
    onSuccess: (updated) => {
      client.setQueryData(queryKey, updated);
      void client.invalidateQueries({ queryKey: ["test-runs", projectId], exact: true });
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteTestRun(projectId, runId),
    onSuccess: () => {
      onNavigate(index);
      void client.invalidateQueries({ queryKey: ["test-runs", projectId], exact: true });
      void client.invalidateQueries({ queryKey: ["testruns", projectId] });
      for (const launch of run?.launches ?? []) {
        void client.invalidateQueries({ queryKey: ["testrun", projectId, launch.id] });
      }
      client.removeQueries({ queryKey, exact: true });
    },
    onError: () => setDialog(null),
  });

  if (!run) return query.error ? <DataError message={query.error.message} /> : <LinearProgress />;

  const canAct = canActInProject(user.access, projectId) && !run.closed;
  const active = run.launches.some((launch) => launch.status === "CREATED" || launch.status === "PROCESSING");
  const error = query.error ?? close.error ?? remove.error;

  return (
    <Stack gap={1.5} sx={{ flex: 1, minHeight: 470, containerType: "inline-size" }}>
      <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1}>
        <Tooltip title="All test runs">
          <IconButton size="small" aria-label="All test runs" onClick={() => onNavigate(index)}><ArrowLeft size={18} /></IconButton>
        </Tooltip>
        <Typography variant="h5" component="h1" sx={{ overflowWrap: "anywhere" }}>{run.name}</Typography>
        <Chip label={run.closed ? "Closed" : "Open"} size="small" variant="outlined" color={run.closed ? "default" : "primary"} />
        <CopyLink path={path} label="Copy test run link" />
        <Stack direction="row" alignItems="center" gap={0.5} ml="auto">
          {canEdit && !run.closed && (
            <Button size="small" startIcon={<Pencil size={14} />} onClick={() => setDialog("edit")}>Edit</Button>
          )}
          {canEdit && (
            <Tooltip title={active && !run.closed ? "Wait for active launches to finish before closing the run." : ""}>
              <span>
                <Button size="small" startIcon={run.closed ? <UnlockKeyhole size={15} /> : <LockKeyhole size={15} />}
                  disabled={close.isPending || (active && !run.closed)} onClick={() => close.mutate(!run.closed)}>
                  {run.closed ? "Reopen" : "Close run"}
                </Button>
              </span>
            </Tooltip>
          )}
          {canDelete && <Tooltip title="Delete test run">
            <IconButton size="small" aria-label="Delete test run" color="error" onClick={() => setDialog("delete")}>
              <Trash2 size={16} />
            </IconButton>
          </Tooltip>}
        </Stack>
      </Stack>
      {run.description && <Typography variant="body2" color="text.secondary"
        sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 96, overflowY: "auto", flexShrink: 0 }}>{run.description}</Typography>}
      {error && <DataError message={error.message} />}
      <Progress counts={run.counts} />
      <Tabs value={launches ? "launches" : "cases"} sx={{ borderBottom: 1, borderColor: "divider", minHeight: 40 }}
        onChange={(_, value) => {
          if (value === "launches") params.set("view", "launches");
          else params.delete("view");
          onNavigate(path + (params.size ? "?" + params.toString() : ""));
        }}>
        <Tab value="cases" icon={<ListChecks size={17} />} iconPosition="start" label={`Results (${run.items.length})`} sx={{ minHeight: 40 }} />
        <Tab value="launches" icon={<Rocket size={16} />} iconPosition="start" label={`Launches (${run.launches.length})`} sx={{ minHeight: 40 }} />
      </Tabs>
      {launches ? (
        <Box sx={{ flex: 1, minHeight: 180, overflowY: "auto" }}>
          <RunLaunches run={run} canAct={canAct} onNavigate={onNavigate} />
        </Box>
      ) : (
        <RunResults run={run} path={path} selectedId={result} canAct={canAct} onNavigate={onNavigate} />
      )}
      {canEdit && !run.closed && dialog === "edit" && (
        <RunEditor projectId={projectId} run={run} onClose={() => setDialog(null)}
          onSaved={(updated) => {
            setDialog(null);
            if (result && !updated.items.some((item) => item.testcase.id === result)) onNavigate(path);
          }} />
      )}
      {canDelete && <ConfirmDeleteDialog open={dialog === "delete"} title="Delete test run?"
        message={`The plan and result history for “${run.name}” will be deleted. Linked launches and the case library will be kept.`}
        pending={remove.isPending} onCancel={() => setDialog(null)} onConfirm={() => remove.mutate()} />}
    </Stack>
  );
}
