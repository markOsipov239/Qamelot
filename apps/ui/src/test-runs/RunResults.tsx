import { Box, Button, Chip, Divider, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { TestRunDetail, TestRunStatus, TestcaseStep } from "@qamelot/contracts";
import { DataError } from "../DataError";
import { saveResult } from "./api";
import { CopyLink, LocalLink } from "./RunBits";

const labels: Record<TestRunStatus, string> = {
  pending: "Pending", passed: "Passed", failed: "Failed", unstable: "Unstable", skipped: "Skipped",
};

function renderCaseStep(step: TestcaseStep, index: number, prefix = ""): JSX.Element {
  const number = prefix ? `${prefix}.${index + 1}` : `${index + 1}`;
  return <Box key={number} sx={{ ml: prefix ? 2 : 0, pl: prefix ? 1 : 0, borderLeft: prefix ? 1 : 0, borderColor: "divider" }}>
    <Box sx={{ display: "grid", gridTemplateColumns: "40px 1fr 1fr", gap: 1 }}>
      <Typography color="text.secondary">{number}</Typography>
      <Typography sx={{ whiteSpace: "pre-wrap" }}>{step.action}</Typography>
      <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>{step.expected}</Typography>
    </Box>
    {(step.steps ?? []).map((child, childIndex) => renderCaseStep(child, childIndex, number))}
  </Box>;
}

export function RunResults({ run, path, selectedId, canAct, onNavigate }: {
  run: TestRunDetail; path: string; selectedId: string | null; canAct: boolean; onNavigate: (href: string) => void;
}) {
  const client = useQueryClient();
  const selected = run.items.find((item) => item.testcase.id === selectedId) ?? run.items[0];
  const [status, setStatus] = useState<TestRunStatus>(selected?.history[0]?.status ?? "passed");
  const [comment, setComment] = useState("");
  useEffect(() => {
    setStatus(selected?.history[0]?.status ?? "passed");
    setComment("");
  }, [selected?.testcase.id]);
  const save = useMutation({
    mutationFn: () => saveResult(run.projectId, run.id, selected.testcase.id, { status, comment }),
    onSuccess: (updated) => {
      client.setQueryData(["test-runs", run.projectId, run.id], updated);
      void client.invalidateQueries({ queryKey: ["test-runs", run.projectId], exact: true });
      setComment("");
    },
  });
  const select = (id: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("result", id);
    onNavigate(`${path}?${params.toString()}`);
  };

  if (!selected) return <Typography color="text.secondary">This run has no test cases.</Typography>;
  return (
    <Stack direction={{ xs: "column", md: "row" }} sx={{ flex: 1, minHeight: 220, overflow: "hidden", border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Stack sx={{ width: { xs: "100%", md: "36%" }, minWidth: 240, overflowY: "auto", borderRight: { md: 1 }, borderColor: "divider" }}>
        {run.items.map((item) => {
          const latest = item.history[0];
          return <Button key={item.testcase.id} color="inherit" onClick={() => select(item.testcase.id)}
            sx={{ justifyContent: "flex-start", textAlign: "left", borderRadius: 0, py: 1, px: 1.5, bgcolor: item.testcase.id === selected.testcase.id ? "action.selected" : undefined }}>
            <Stack sx={{ minWidth: 0, width: "100%" }}>
              <Typography variant="body2" noWrap>{item.testcase.caseKey} · {item.testcase.title}</Typography>
              <Typography variant="caption" color="text.secondary">{latest ? labels[latest.status] : "Pending"}{item.history.length > 1 ? ` · ${item.history.length} updates` : ""}</Typography>
            </Stack>
          </Button>;
        })}
      </Stack>
      <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0, overflowY: "auto", p: 2 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          <Chip label={selected.testcase.caseKey} size="small" variant="outlined" />
          <Typography variant="h6" sx={{ flex: 1 }}>{selected.testcase.title}</Typography>
          <CopyLink path={`${path}?result=${selected.testcase.id}`} label="Copy test result link" />
          <Button size="small" onClick={() => onNavigate(`/projects/${run.projectId}/testcases/${selected.testcase.id}`)}>Open case</Button>
        </Stack>
        <Typography sx={{ whiteSpace: "pre-wrap" }}>{selected.testcase.description || "No description"}</Typography>
        {selected.testcase.preconditions && <Box><Typography variant="subtitle2">Preconditions</Typography><Typography sx={{ whiteSpace: "pre-wrap" }}>{selected.testcase.preconditions}</Typography></Box>}
        {!!selected.testcase.steps.length && <Stack spacing={1}><Typography variant="subtitle2">Steps</Typography>{selected.testcase.steps.map((step, index) => renderCaseStep(step, index))}</Stack>}
        {canAct && !run.closed && <>
          <Divider />
          <Typography variant="subtitle2">Record result</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
            <TextField select size="small" label="Status" value={status} onChange={(event) => setStatus(event.target.value as TestRunStatus)} sx={{ minWidth: 150 }}>
              {Object.entries(labels).filter(([key]) => key !== "pending").map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
            </TextField>
            <TextField size="small" fullWidth multiline label="Comment" value={comment} onChange={(event) => setComment(event.target.value)} />
            <Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button>
          </Stack>
          {save.error && <DataError message={save.error.message} />}
        </>}
        <Divider />
        <Typography variant="subtitle2">History</Typography>
        {!selected.history.length && <Typography variant="body2" color="text.secondary">No results recorded yet.</Typography>}
        {selected.history.map((event) => <Stack key={event.id} direction="row" gap={1} alignItems="baseline" flexWrap="wrap">
          <Chip size="small" label={labels[event.status]} color={event.status === "passed" ? "success" : event.status === "failed" ? "error" : "default"} />
          <Typography variant="caption" color="text.secondary">{event.author} · {event.createdAt}</Typography>
          {event.launchId && <LocalLink href={`/projects/${run.projectId}/runs/${event.launchId}`} onNavigate={onNavigate}>Launch #{event.launchId}</LocalLink>}
          {event.comment && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", width: "100%" }}>{event.comment}</Typography>}
        </Stack>)}
      </Stack>
    </Stack>
  );
}
