import { Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { canAdminProject, canViewProject } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { createTestcase, fetchProjects, fetchTestcase, fetchTestcases } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";

export function TestcasesPage({
  user,
  projectId,
  caseId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  caseId?: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [caseKey, setCaseKey] = useState("");
  const [title, setTitle] = useState("");
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const list = useQuery({ queryKey: ["testcases", projectId], queryFn: () => fetchTestcases(projectId), retry: false });
  const current = useQuery({
    queryKey: ["testcase", projectId, caseId],
    queryFn: () => fetchTestcase(projectId, caseId!),
    enabled: Boolean(caseId),
    retry: false,
  });
  const create = useMutation({
    mutationFn: () => createTestcase(projectId, { caseKey, title, description: "", team: "", source: "qamelot", externalUrl: "", externalId: "", legacyId: "" }),
    onSuccess: async (item) => {
      setCaseKey("");
      setTitle("");
      await queryClient.invalidateQueries({ queryKey: ["testcases", projectId] });
      onNavigate(`/projects/${projectId}/cases/${item.id}`);
    },
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  const project = projects.data?.find((item) => item.id === projectId);

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Testcases
      </Typography>
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {list.error ? <DataError message={list.error.message} /> : null}
      {canAdminProject(user.access, projectId) ? (
        <Stack direction="row" spacing={1}>
          <TextField size="small" label="Key" value={caseKey} onChange={(event) => setCaseKey(event.target.value)} />
          <TextField size="small" label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <Button disabled={!caseKey.trim() || !title.trim() || create.isPending} onClick={() => create.mutate()}>
            Add
          </Button>
        </Stack>
      ) : null}
      {current.data ? (
        <Stack spacing={0.5}>
          <Typography variant="h6">{current.data.title}</Typography>
          <Typography color="text.secondary">
            {current.data.caseKey} · {current.data.source}
            {current.data.legacyId ? ` · legacy ${current.data.legacyId}` : ""}
          </Typography>
          {current.data.externalUrl ? (
            <Typography>
              <a href={current.data.externalUrl} target="_blank" rel="noreferrer">
                External testcase
              </a>
            </Typography>
          ) : null}
          <Typography>{current.data.description || "No description"}</Typography>
        </Stack>
      ) : null}
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Key</TableCell>
            <TableCell>Title</TableCell>
            <TableCell>Source</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(list.data ?? []).map((item) => (
            <TableRow key={item.id} hover sx={{ cursor: "pointer" }} onClick={() => onNavigate(`/projects/${projectId}/cases/${item.id}`)}>
              <TableCell>{item.caseKey}</TableCell>
              <TableCell>{item.title}</TableCell>
              <TableCell>{item.source}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Stack>
  );
}
