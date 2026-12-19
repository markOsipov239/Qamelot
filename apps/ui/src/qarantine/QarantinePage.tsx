import { Button, Stack, Typography } from "@mui/material";
import { Plus } from "lucide-react";
import {
  canActInProject,
  canViewProject,
  formatSearchChips,
  parseBlockedTasks,
  qarantineFilterPayloadSchema,
  type BlockedTest,
  type BlockedTestWrite,
} from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import {
  blockTest,
  editBlockedTest,
  fetchBlockedTests,
  fetchProjectIntegrations,
  fetchProjects,
  fetchTaskStatuses,
  unblockTest,
} from "../api";
import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { DataError } from "../DataError";
import { filterIdFromSearch, looksLikeFilterId } from "../search/savedFilter";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { AddBlockedTestDialog } from "./AddBlockedTestDialog";
import { BlockedTestsTable } from "./BlockedTestsTable";
import { coloredBlockedTokens } from "./chipColor";
import { QarantineSearchBar } from "./QarantineSearchBar";
import { qarantineHref, qarantineParamsFromSearch } from "./qarantineSearch";
import { chipsFromSearch, toggleSearchChip } from "./searchChips";

export function QarantinePage({
  user,
  projectId,
  search,
  onNavigate,
}: {
  user: AppUser;
  projectId: number;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const urlParams = qarantineParamsFromSearch(search);
  const [chips, setChips] = useState(() => chipsFromSearch(urlParams.q, urlParams.task));
  const [applied, setApplied] = useState({ q: formatSearchChips(chipsFromSearch(urlParams.q, urlParams.task)), task: "" });
  const [filterError, setFilterError] = useState<string | null>(null);
  const [savedAuthor, setSavedAuthor] = useState("");
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const project = projects.data?.find((item) => item.id === projectId);
  const tests = useQuery({
    queryKey: ["blocked-tests", projectId, applied.q, applied.task],
    queryFn: () => fetchBlockedTests(projectId, applied),
    retry: false,
  });
  const integrations = useQuery({
    queryKey: ["project-integrations", projectId],
    queryFn: () => fetchProjectIntegrations(projectId),
    retry: false,
  });
  const tasks = useMemo(
    () => [...new Set((tests.data ?? []).flatMap((item) => parseBlockedTasks(item.tmsTask)))],
    [tests.data],
  );
  const statuses = useQuery({
    queryKey: ["blocked-test-statuses", projectId, tasks],
    queryFn: () => fetchTaskStatuses(projectId, tasks),
    enabled: tasks.length > 0,
    retry: false,
  });
  const [adding, setAdding] = useState(false);
  const [pendingUnblock, setPendingUnblock] = useState<BlockedTest | null>(null);
  const canEdit = canActInProject(user.access, projectId);

  useEffect(() => {
    if (filterIdFromSearch(search)) {
      return;
    }
    const next = qarantineParamsFromSearch(search);
    const nextChips = chipsFromSearch(next.q, next.task);
    setApplied({ q: formatSearchChips(nextChips), task: "" });
    setChips(nextChips);
    setSavedAuthor("");
  }, [search]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["blocked-tests", projectId] });
    await queryClient.invalidateQueries({ queryKey: ["blocked-test-history", projectId] });
  };

  const add = useMutation({
    mutationFn: (input: BlockedTestWrite) => blockTest(projectId, input),
    onSuccess: async () => {
      setAdding(false);
      await refresh();
    },
  });
  const edit = useMutation({
    mutationFn: (test: BlockedTest) =>
      editBlockedTest(projectId, test.id, {
        fullName: test.fullName,
        testcaseId: test.testcaseId,
        tmsTask: test.tmsTask,
        comment: test.comment,
        branchFilter: test.branchFilter,
        team: test.team,
        allowTrialRuns: test.allowTrialRuns,
      }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (test: BlockedTest) => unblockTest(projectId, test.id),
    onSuccess: async () => {
      setPendingUnblock(null);
      await refresh();
    },
  });

  function applyChips(next: string[]) {
    setFilterError(null);
    if (looksLikeFilterId(formatSearchChips(next))) {
      return;
    }
    setSavedAuthor("");
    setChips(next);
    setApplied({ q: formatSearchChips(next), task: "" });
  }

  function applySaved(payload: unknown, _filterId: string, _name: string, authorName: string) {
    const parsed = qarantineFilterPayloadSchema.safeParse(payload);
    if (!parsed.success || parsed.data.projectId !== projectId) {
      setFilterError("Could not load filter");
      return;
    }
    setFilterError(null);
    setSavedAuthor(authorName);
    const nextChips = chipsFromSearch(parsed.data.q, parsed.data.task);
    setChips(nextChips);
    setApplied({ q: formatSearchChips(nextChips), task: "" });
  }

  function applyChipList(next: string[]) {
    applyChips(next);
    onNavigate(qarantineHref(projectId, { q: formatSearchChips(next) }));
  }

  function filterByTask(task: string) {
    applyChipList(chips.includes(task) ? chips : [...chips, task]);
  }

  function toggleChip(token: string) {
    applyChipList(toggleSearchChip(chips, token));
  }

  if (!canViewProject(user.access, projectId)) {
    return <Typography>This page is available to a project member.</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" sx={{ mb: `${headingGap}px` }}>
        <Typography variant="h5" component="h1">
          Qarantine
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: 2 }}>
          {canEdit ? (
            <Button size="small" variant="contained" startIcon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>
              Add
            </Button>
          ) : null}
          <Button size="small" onClick={() => onNavigate(`/projects/${projectId}/qarantine/history`)}>
            History
          </Button>
        </Stack>
      </Stack>
      <QarantineSearchBar
        path={`/projects/${projectId}/qarantine`}
        search={search}
        chips={chips}
        coloredTokens={coloredBlockedTokens(tests.data ?? [])}
        textHref={(value) => qarantineHref(projectId, { q: value })}
        onChipsChange={setChips}
        onNavigate={onNavigate}
        onApplyChips={applyChips}
        onApplySaved={applySaved}
        onError={setFilterError}
      />
      {savedAuthor ? (
        <Typography color="text.secondary" variant="body2">
          Saved by {savedAuthor}
        </Typography>
      ) : null}
      {filterError ? <DataError message={filterError} /> : null}
      {projects.error ? <DataError message={projects.error.message} /> : null}
      {projects.data && !project ? <DataError message="Project not found" /> : null}
      {tests.error ? <DataError message={tests.error.message} /> : null}
      {edit.error ? <DataError message={edit.error.message} /> : null}
      <BlockedTestsTable
        projectId={projectId}
        tests={tests.data ?? []}
        integrations={integrations.data ?? []}
        statuses={Object.fromEntries((statuses.data ?? []).map((item) => [item.task, item]))}
        canEdit={canEdit}
        onEdit={(test) => edit.mutate(test)}
        onUnblock={setPendingUnblock}
        onFilterTask={filterByTask}
        onChanged={refresh}
        onNavigate={onNavigate}
        searchChips={chips}
        onToggleSearchChip={toggleChip}
      />
      <AddBlockedTestDialog
        open={adding}
        pending={add.isPending}
        error={add.error?.message ?? null}
        onCancel={() => setAdding(false)}
        onSubmit={(input) => add.mutate(input)}
      />
      <ConfirmDeleteDialog
        open={pendingUnblock != null}
        title="Unblock test"
        message={pendingUnblock ? `Unblock ${pendingUnblock.fullName}?` : ""}
        confirmLabel="Unblock"
        pending={remove.isPending}
        onCancel={() => setPendingUnblock(null)}
        onConfirm={() => {
          if (pendingUnblock) {
            remove.mutate(pendingUnblock);
          }
        }}
      />
    </Stack>
  );
}
