import { Button, Chip, LinearProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { canEditTms, canViewProject, formatTestrunDateTime } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Plus, Rocket } from "lucide-react";
import { useState } from "react";

import { DataError } from "../DataError";
import type { AppUser } from "../user/user";
import { listTestRuns } from "./api";
import { CopyLink, LocalLink, Progress } from "./RunBits";
import { RunDetail } from "./RunDetail";
import { RunEditor } from "./RunEditor";

export type RunPageProps = {
  projectId: number;
  user: AppUser;
  onNavigate: (href: string) => void;
  search: string;
};

export function TestRunsPage({ runId, ...props }: RunPageProps & { runId?: string }) {
  if (!canViewProject(props.user.access, props.projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  return runId
    ? <RunDetail {...props} key={runId} runId={runId} />
    : <RunList {...props} key={props.projectId} />;
}

function RunList({ user, projectId, search, onNavigate }: RunPageProps) {
  const [filter, setFilter] = useState("all");
  const [term, setTerm] = useState("");
  const path = `/projects/${projectId}/test-runs`;
  const params = new URLSearchParams(search);
  const canEdit = canEditTms(user.access, projectId);
  const runs = useQuery({
    queryKey: ["test-runs", projectId],
    queryFn: () => listTestRuns(projectId),
    retry: false,
    refetchInterval: (query) => query.state.data?.some((run) => !run.closed) ? 30_000 : false,
  });
  const visible = runs.data?.filter((run) =>
    (filter === "all" || run.closed === (filter === "closed")) &&
    [run.name, run.description, run.id].some((value) => value.toLowerCase().includes(term.trim().toLowerCase())),
  );

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" spacing={2}>
        <Typography variant="h5" component="h1">Test runs</Typography>
        {canEdit && <Button size="small" variant="contained" startIcon={<Plus size={16} />}
          onClick={() => onNavigate(path + "?new=1")}>New test run</Button>}
      </Stack>
      {runs.isLoading && <LinearProgress />}
      {runs.error && <DataError message={runs.error.message} />}
      {runs.data?.length === 0 && (
        <Stack alignItems="center" spacing={1} py={7} color="text.secondary">
          <ClipboardList size={32} />
          <Typography color="text.primary" variant="h6">No test runs yet</Typography>
          <Typography variant="body2" align="center">
            {canEdit ? "Create a run to track manual checks and automated results together." : "Planned test runs will appear here."}
          </Typography>
        </Stack>
      )}
      {!!runs.data?.length && (
        <Stack direction="row" gap={1.5} useFlexGap flexWrap="wrap">
          <TextField size="small" label="Search test runs" value={term} onChange={(e) => setTerm(e.target.value)}
            sx={{ width: 320, maxWidth: "100%" }} />
          <TextField select size="small" label="Status" value={filter} onChange={(e) => setFilter(e.target.value)}
            sx={{ minWidth: 130 }}>
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="open">Open</MenuItem>
            <MenuItem value="closed">Closed</MenuItem>
          </TextField>
        </Stack>
      )}
      {!!runs.data?.length && !visible?.length && <Typography color="text.secondary">No matching test runs.</Typography>}
      {visible?.map((run) => (
        <Stack key={run.id} sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, p: 2, bgcolor: "background.paper" }} gap={1.5}>
          <Stack direction="row" gap={1} alignItems="center" useFlexGap flexWrap="wrap">
            <Typography fontWeight={600}><LocalLink href={`${path}/${run.id}`} onNavigate={onNavigate}>{run.name}</LocalLink></Typography>
            <Chip size="small" variant="outlined" label={run.closed ? "Closed" : "Open"} color={run.closed ? "default" : "primary"} />
            <CopyLink path={`${path}/${run.id}`} label="Copy test run link" />
            <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
              Updated {formatTestrunDateTime(run.updatedAt)}
            </Typography>
          </Stack>
          {run.description && <Typography variant="body2" color="text.secondary" noWrap>{run.description}</Typography>}
          <Stack direction="row" alignItems="center" gap={3} useFlexGap flexWrap="wrap" sx={{ "& > :first-child": { flex: "1 1 400px" } }}>
            <Progress counts={run.counts} />
            <Button size="small" startIcon={<Rocket size={15} />} onClick={() => onNavigate(`${path}/${run.id}?view=launches`)}>
              Launches ({run.launchCount})
            </Button>
          </Stack>
        </Stack>
      ))}
      {canEdit && params.get("new") === "1" && (
        <RunEditor projectId={projectId} initialCase={params.get("case")} onClose={() => onNavigate(path)}
          onSaved={(run) => onNavigate(`${path}/${run.id}?result=${run.items[0].testcase.id}`)} />
      )}
    </Stack>
  );
}
