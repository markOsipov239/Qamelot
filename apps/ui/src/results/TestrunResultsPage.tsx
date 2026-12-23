import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import {
  canActInProject,
  canViewProject,
  formatTestrunDuration,
  testrunStatusLabels,
  type TestResultListMode,
  type TestResultListQuery,
} from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  addTestResultComment,
  fetchBlockedTests,
  fetchProjects,
  fetchTestrun,
  fetchTestrunResult,
  fetchTestrunResultFacets,
  fetchTestrunResults,
  saveTestResultReview,
} from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ResultDetail } from "./ResultDetail";
import { ResultFilters } from "./ResultFilters";
import { ResultList } from "./ResultList";
import { ResultListModeSwitch } from "./ResultListModeSwitch";
import { resultStatusColor } from "./resultUi";
import {
  readResultListMode,
  readResultListWidth,
  resultListModeKey,
  resultListWidthAfterDrag,
  resultListWidthKey,
} from "./resultView";

const defaultQuery: TestResultListQuery = { statuses: [], resolutions: [], skip: 0, limit: 200 };

export function TestrunResultsPage({
  user,
  projectId,
  testRunId,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  testRunId: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<TestResultListMode>(() => readResultListMode(localStorage, resultListModeKey));
  const [query, setQuery] = useState<TestResultListQuery>(defaultQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listWidth, setListWidth] = useState(() => readResultListWidth(localStorage, resultListWidthKey));
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    localStorage.setItem(resultListWidthKey, String(listWidth));
  }, [listWidth]);

  useEffect(() => {
    localStorage.setItem(resultListModeKey, mode);
  }, [mode]);

  function startListResize(event: { clientX: number; preventDefault: () => void }) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = listWidth;
    setDragging(true);
    function onMove(moveEvent: MouseEvent) {
      setListWidth(resultListWidthAfterDrag(startWidth, startX, moveEvent.clientX));
    }
    function onUp() {
      setDragging(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const run = useQuery({
    queryKey: ["testrun", projectId, testRunId],
    queryFn: () => fetchTestrun(projectId, testRunId),
    retry: false,
    refetchInterval: (item) => (item.state.data?.status === "PROCESSING" ? 5000 : false),
  });
  const results = useQuery({
    queryKey: ["testrun-results", projectId, testRunId, query],
    queryFn: () => fetchTestrunResults(projectId, testRunId, query),
    retry: false,
    refetchInterval: run.data?.status === "PROCESSING" ? 5000 : false,
  });
  const facets = useQuery({
    queryKey: ["testrun-result-facets", projectId, testRunId],
    queryFn: () => fetchTestrunResultFacets(projectId, testRunId),
    retry: false,
    refetchInterval: run.data?.status === "PROCESSING" ? 5000 : false,
  });
  const blocked = useQuery({
    queryKey: ["blocked-tests", projectId],
    queryFn: () => fetchBlockedTests(projectId),
    retry: false,
  });
  const selected = selectedId ?? results.data?.results[0]?.id ?? null;
  const detail = useQuery({
    queryKey: ["testrun-result", projectId, testRunId, selected],
    queryFn: () => fetchTestrunResult(projectId, testRunId, selected!),
    enabled: Boolean(selected),
    retry: false,
  });
  const review = useMutation({
    mutationFn: (resolution: Parameters<typeof saveTestResultReview>[3]) =>
      saveTestResultReview(projectId, testRunId, selected!, resolution),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["testrun-result", projectId, testRunId, selected] });
      await queryClient.invalidateQueries({ queryKey: ["testrun-results", projectId, testRunId] });
    },
  });
  const comment = useMutation({
    mutationFn: (body: string) => addTestResultComment(projectId, testRunId, selected!, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["testrun-result", projectId, testRunId, selected] });
    },
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  const project = projects.data?.find((item) => item.id === projectId);
  const passed = run.data?.successCount ?? 0;
  const failed = run.data?.failsCount ?? 0;
  const total = run.data?.testsCount ?? 0;

  return (
    <Stack spacing={1.5} sx={{ flex: 1, minHeight: 0, height: "100%" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
          Testrun {testRunId}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button onClick={() => onNavigate(`/projects/${projectId}/runs/${testRunId}/timeline`)}>Timeline</Button>
          <Button onClick={() => onNavigate(`/projects/${projectId}/testruns`)}>Back</Button>
        </Stack>
      </Stack>
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {run.error ? <DataError message={run.error.message} /> : null}
      {run.data ? (
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
          <Chip size="small" label={testrunStatusLabels[run.data.status]} />
          <Chip size="small" label={`${passed} passed`} sx={{ bgcolor: resultStatusColor.SUCCESS, color: "#121417" }} />
          <Chip size="small" label={`${failed} failed`} sx={{ bgcolor: resultStatusColor.FAILURE, color: "#121417" }} />
          <Chip size="small" label={`${total} total`} />
          {run.data.durationMs != null ? (
            <Typography variant="body2" color="text.secondary">
              {formatTestrunDuration(run.data.durationMs)}
            </Typography>
          ) : null}
          {run.data.branch ? (
            <Typography variant="body2" color="text.secondary">
              {run.data.branch}
            </Typography>
          ) : null}
          {run.data.environment ? (
            <Typography variant="body2" color="text.secondary">
              {run.data.environment}
            </Typography>
          ) : null}
        </Stack>
      ) : null}
      {results.error ? <DataError message={results.error.message} /> : null}
      <Box sx={{ display: "flex", alignItems: "stretch", flex: 1, minHeight: 0, gap: 0 }}>
        <Box
          sx={{
            width: { xs: "100%", md: listWidth },
            flexShrink: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            overflow: "hidden",
            minHeight: 0,
            bgcolor: "background.paper",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box sx={{ p: 1, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
            <ResultFilters query={query} runners={facets.data?.runners ?? []} onChange={setQuery} />
          </Box>
          <Box sx={{ overflow: "auto", flex: 1, minHeight: 0 }}>
            <ResultList
              results={results.data?.results ?? []}
              blockedTests={blocked.data ?? []}
              mode={mode}
              selectedId={selected}
              projectId={projectId}
              onSelect={(result) => setSelectedId(result.id)}
              onNavigate={onNavigate}
            />
          </Box>
          <ResultListModeSwitch
            mode={mode}
            count={results.data ? `${results.data.results.length}/${results.data.total}` : ""}
            onMode={setMode}
          />
        </Box>
        <Box
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize test list"
          onMouseDown={startListResize}
          sx={{
            display: { xs: "none", md: "block" },
            width: 8,
            cursor: "ew-resize",
            flexShrink: 0,
            bgcolor: dragging ? "primary.main" : "divider",
            opacity: dragging ? 0.7 : 0.45,
            "&:hover": { opacity: 0.8, bgcolor: "primary.main" },
          }}
        />
        <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, border: 1, borderColor: "divider", borderRadius: 1, p: 1.5, overflow: "auto", bgcolor: "background.paper", display: "flex", flexDirection: "column" }}>
          {detail.error ? <DataError message={detail.error.message} /> : null}
          {detail.data ? (
            <ResultDetail
              detail={detail.data}
              canAct={canActInProject(user.access, projectId)}
              projectId={projectId}
              onNavigate={onNavigate}
              onReview={(resolution) => review.mutate(resolution)}
              onComment={(body) => comment.mutate(body)}
            />
          ) : (
            <Typography color="text.secondary">Select a test</Typography>
          )}
        </Box>
      </Box>
    </Stack>
  );
}
