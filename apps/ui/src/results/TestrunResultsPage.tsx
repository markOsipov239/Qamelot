import { Box, Button, Stack, Typography } from "@mui/material";
import { ChartGantt, ChevronLeft } from "lucide-react";
import {
  canActInProject,
  canAdminProject,
  canEditTms,
  canViewProject,
  emptyTestrunFilter,
  type TestResultListMode,
  type TestResultListQuery,
  type ProjectAutoTestExportField,
} from "@qamelot/contracts";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import {
  addTestResultComment,
  cancelTestrun,
  deleteTestrun,
  exportTestResultToTestcase,
  fetchBlockedTests,
  fetchProjects,
  fetchTestrun,
  fetchTestrunResult,
  fetchTestrunResultFacets,
  fetchTestrunResults,
  saveTestResultReview,
} from "../api";
import { DataError } from "../DataError";
import { useAlerts } from "../alerts/AlertProvider";
import { RunLaunchDialog } from "../testruns/RunLaunchDialog";
import { TestrunCard } from "../testruns/TestrunCard";
import type { AppUser } from "../user/user";
import { ResultDetail } from "./ResultDetail";
import { ResultFilters } from "./ResultFilters.tsx";
import { ResultList } from "./ResultList";
import { ResultListModeSwitch } from "./ResultListModeSwitch";
import { nextResultOffset, flattenResultPages } from "./resultPagination";
import { readResultLocation, replaceResultSearch, resultSearch } from "./resultLocation";
import {
  readResultListMode,
  readResultListWidth,
  resultListModeKey,
  resultListWidthAfterDrag,
  resultListWidthKey,
} from "./resultView";

export function TestrunResultsPage({
  user,
  projectId,
  testRunId,
  search,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  testRunId: string;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlerts();
  const [rerunSeed, setRerunSeed] = useState<{ branch: string; params: { name: string; value: string }[] } | null>(null);
  const [mode, setMode] = useState<TestResultListMode>(() => readResultListMode(localStorage, resultListModeKey));
  const location = useMemo(() => readResultLocation(search), [search]);
  const query = location.filters;
  const setQuery = (filters: TestResultListQuery) => replaceResultSearch({ ...location, filters, result: null, retry: undefined });
  const setSelectedId = (id: string) => onNavigate(`/projects/${projectId}/runs/${testRunId}` + resultSearch({ ...location, result: id, retry: undefined }));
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
  const results = useInfiniteQuery({
    queryKey: ["testrun-results", projectId, testRunId, query],
    queryFn: ({ pageParam }) => fetchTestrunResults(projectId, testRunId, { ...query, skip: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextResultOffset,
    retry: false,
    refetchInterval: run.data?.status === "PROCESSING" ? 5000 : false,
  });
  const loadedResults = useMemo(() => flattenResultPages(results.data?.pages ?? []), [results.data]);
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
  const selected = location.result ?? loadedResults[0]?.id ?? null;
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
  const testcaseExport = useMutation({
    mutationFn: ({ attempt, fields }: { attempt: number; fields: ProjectAutoTestExportField[] }) =>
      exportTestResultToTestcase(projectId, testRunId, selected!, attempt, fields),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["testrun-result", projectId, testRunId, selected] }),
        queryClient.invalidateQueries({ queryKey: ["testcase", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["case-index", projectId] }),
      ]);
      showAlert("Testcase updated from automated test", "success");
    },
    onError: (error) => showAlert(error.message, "error"),
  });
  const cancel = useMutation({
    mutationFn: () => cancelTestrun(projectId, testRunId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["testrun", projectId, testRunId] });
      void queryClient.invalidateQueries({ queryKey: ["testruns", projectId] });
      showAlert("Testrun canceled", "success");
    },
    onError: (error) => showAlert(error.message, "error"),
  });
  const remove = useMutation({
    mutationFn: () => deleteTestrun(projectId, testRunId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["testruns", projectId] });
      showAlert("Testrun deleted", "success");
      onNavigate(`/projects/${projectId}/testruns`);
    },
    onError: (error) => showAlert(error.message, "error"),
  });

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }
  const project = projects.data?.find((item) => item.id === projectId);

  return (
    <Stack spacing={1.5} sx={{ flex: 1, minHeight: 0, height: "100%" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1" sx={{ mb: 0 }}>
          Testrun results
        </Typography>
        <Stack direction="row" spacing={1}>
        <Button startIcon={<ChartGantt size={16} />} onClick={() => onNavigate(`/projects/${projectId}/runs/${testRunId}/timeline` + resultSearch(location))}>Timeline</Button>
        <Button startIcon={<ChevronLeft size={16} />} onClick={() => onNavigate(`/projects/${projectId}/testruns`)}>Back</Button>
        </Stack>
      </Stack>
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {run.error ? <DataError message={run.error.message} /> : null}
      {run.data ? <TestrunCard overview run={run.data} filter={emptyTestrunFilter()}
        canAct={canActInProject(user.access, projectId)} canDelete={canAdminProject(user.access, projectId)}
        onFilter={() => {}} onOpen={() => {}} onRerun={(item) => setRerunSeed({ branch: item.branch, params: item.params })}
        onCancel={() => { if (window.confirm("This Testrun will be canceled. Are you sure?")) cancel.mutate(); }}
        onDelete={() => { if (window.confirm("This Testrun will be deleted. Are you sure?")) remove.mutate(); }} /> : null}
      <RunLaunchDialog projectId={projectId} open={Boolean(rerunSeed)} seed={rerunSeed} onClose={() => setRerunSeed(null)}
        onStarted={(id) => { setRerunSeed(null); onNavigate(`/projects/${projectId}/runs/${id}`); }} />
      {results.error && !results.isFetchNextPageError ? <DataError message={results.error.message} /> : null}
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
              results={loadedResults}
              blockedTests={blocked.data ?? []}
              mode={mode}
              selectedId={selected}
              projectId={projectId}
              onSelect={(result) => setSelectedId(result.id)}
              onNavigate={onNavigate}
            />
            {results.isFetchNextPageError && results.error ? <DataError message={results.error.message} /> : null}
            {results.hasNextPage ? (
              <Box sx={{ p: 1, display: "flex", justifyContent: "center" }}>
                <Button size="small" disabled={results.isFetching} onClick={() => void results.fetchNextPage()}>
                  {results.isFetchingNextPage ? "Loading…" : "Load more"}
                </Button>
              </Box>
            ) : null}
          </Box>
          <ResultListModeSwitch
            mode={mode}
            count={results.data ? `${loadedResults.length}/${results.data.pages[0].total}` : ""}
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
              requestedAttempt={location.retry}
              onAttemptChange={(retry) => replaceResultSearch({ ...location, result: selected, retry })}
              canAct={canActInProject(user.access, projectId)}
              projectId={projectId}
              onNavigate={onNavigate}
              onReview={(resolution) => review.mutate(resolution)}
              onComment={(body) => comment.mutate(body)}
              autoExportEnabled={project?.autoTestExportEnabled ?? false}
              autoExportFields={project?.autoTestExportFields ?? []}
              canExportTestcase={canEditTms(user.access, projectId)}
              exportPending={testcaseExport.isPending}
              exportError={testcaseExport.error?.message}
              onExportTestcase={(attempt, fields) => testcaseExport.mutate({ attempt, fields })}
            />
          ) : (
            <Typography color="text.secondary">Select a test</Typography>
          )}
        </Box>
      </Box>
    </Stack>
  );
}
