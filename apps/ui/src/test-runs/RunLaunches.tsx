import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, ListItemButton,
  Radio, Stack, TextField, Typography,
} from "@mui/material";
import { formatTestrunDateTime, testrunStatusLabels, type TestRunDetail, type Testrun } from "@qamelot/contracts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GitBranch, Link2, Play } from "lucide-react";
import { useState } from "react";

import { fetchTestruns } from "../api";
import { DataError } from "../DataError";
import { RunLaunchDialog } from "../testruns/RunLaunchDialog";
import { linkLaunch } from "./api";
import { CopyLink, LocalLink } from "./RunBits";

function LaunchInfo({ launch }: { launch: Testrun }) {
  return (
    <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center" useFlexGap color="text.secondary">
      <Typography variant="body2" color="text.primary">{testrunStatusLabels[launch.status]}</Typography>
      {launch.branch && <Stack direction="row" gap={0.5} alignItems="center"><GitBranch size={13} />
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{launch.branch}</Typography></Stack>}
      {launch.environment && <Typography variant="body2">{launch.environment}</Typography>}
      <Typography variant="body2">{formatTestrunDateTime(launch.createdAt)}</Typography>
      <Typography variant="body2">{launch.testsCount} tests</Typography>
    </Stack>
  );
}

export function RunLaunches({ run, canAct, onNavigate }: {
  run: TestRunDetail; canAct: boolean; onNavigate: (href: string) => void;
}) {
  const [dialog, setDialog] = useState<"link" | "new" | null>(null);
  const client = useQueryClient();
  const projectId = run.projectId;
  return (
    <Stack gap={2}>
      {canAct && (
        <Stack gap={1} alignItems="flex-start">
          <Typography variant="body2" color="text.secondary">
            A launch runs with the selected CI parameters. Only matching test cases update this run.
          </Typography>
          <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
            <Button size="small" variant="contained" startIcon={<Play size={15} />} onClick={() => setDialog("new")}>
              Start launch
            </Button>
            <Button size="small" startIcon={<Link2 size={16} />} onClick={() => setDialog("link")}>Link existing launch</Button>
          </Stack>
        </Stack>
      )}
      {!run.launches.length && <Typography color="text.secondary">No linked launches.</Typography>}
      {run.launches.map((launch) => {
        const path = `/projects/${projectId}/runs/${launch.id}`;
        return (
          <Stack direction="row" key={launch.id} alignItems="center" gap={2} useFlexGap flexWrap="wrap" sx={{ pb: 1, borderBottom: 1, borderColor: "divider" }}>
            <LocalLink href={path} onNavigate={onNavigate}>#{launch.id}</LocalLink>
            <LaunchInfo launch={launch} />
            <Box sx={{ ml: "auto" }}><CopyLink path={path} label="Copy launch link" /></Box>
          </Stack>
        );
      })}
      {canAct && dialog === "new" && <RunLaunchDialog open projectId={projectId} testRunId={run.id}
        onClose={() => setDialog(null)} onStarted={(id) => {
          void client.invalidateQueries({ queryKey: ["test-runs", projectId] });
          void client.invalidateQueries({ queryKey: ["testruns", projectId] });
          setDialog(null);
          onNavigate(`/projects/${projectId}/runs/${id}`);
        }} />}
      {canAct && dialog === "link" && <LinkLaunchDialog run={run} onClose={() => setDialog(null)} />}
    </Stack>
  );
}

function LinkLaunchDialog({ run, onClose }: { run: TestRunDetail; onClose: () => void }) {
  const client = useQueryClient();
  const { projectId } = run;
  const [term, setTerm] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const options = useInfiniteQuery({
    queryKey: ["testruns", projectId, "link-to-run"],
    queryFn: ({ pageParam }) => fetchTestruns(projectId, { statuses: [], skip: pageParam, limit: 100 }),
    initialPageParam: 0,
    getNextPageParam: (last, _all, skip) => last.hasMore ? skip + last.testruns.length : undefined,
    retry: false,
  });
  const link = useMutation({
    mutationFn: (id: string) => linkLaunch(projectId, run.id, id),
    onSuccess: (updated, launchId) => {
      client.setQueryData(["test-runs", projectId, run.id], updated);
      void client.invalidateQueries({ queryKey: ["test-runs", projectId], exact: true });
      void client.invalidateQueries({ queryKey: ["testruns", projectId] });
      void client.invalidateQueries({ queryKey: ["testrun", projectId, launchId] });
      onClose();
    },
  });
  const filtered = options.data?.pages.flatMap((page) => page.testruns)
    .filter((launch) => !launch.tmsRunId && !run.launches.some((item) => item.id === launch.id))
    .filter((launch) => [launch.id, launch.branch, launch.environment].some((value) => value.toLowerCase().includes(term.trim().toLowerCase())));

  return (
    <Dialog open fullWidth maxWidth="md" onClose={link.isPending ? undefined : onClose}>
      <DialogTitle>Link existing launch</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} pt={0.5}>
          <TextField autoFocus size="small" label="Filter loaded launches by ID, branch or environment"
            value={term} onChange={(e) => { setTerm(e.target.value); setSelectedId(""); }} />
          <Typography variant="body2" color="text.secondary">
            Only unlinked launches are available. Linking imports matching results into the run history.
          </Typography>
          {options.error && <DataError message={options.error.message} />}
          {options.isFetching && <LinearProgress />}
          <Box sx={{ maxHeight: "50vh", overflowY: "auto" }}>
            {filtered?.map((launch) => (
              <ListItemButton key={launch.id} selected={selectedId === launch.id} onClick={() => setSelectedId(launch.id)}>
                <Radio checked={selectedId === launch.id} size="small" value={launch.id} slotProps={{ input: { "aria-label": launch.id } }} />
                <Stack><Typography variant="body2" fontWeight={600}>#{launch.id}</Typography><LaunchInfo launch={launch} /></Stack>
              </ListItemButton>
            ))}
            {filtered?.length === 0 && <Typography color="text.secondary">No matching launches in this list.</Typography>}
            {options.hasNextPage && <Button disabled={options.isFetching} onClick={() => void options.fetchNextPage()}>Load older launches</Button>}
          </Box>
          {link.error && <DataError message={link.error.message} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={link.isPending}>Cancel</Button>
        <Button variant="contained" disabled={!selectedId || link.isPending || !filtered?.some((launch) => launch.id === selectedId)}
          onClick={() => link.mutate(selectedId)}>Link launch</Button>
      </DialogActions>
    </Dialog>
  );
}
