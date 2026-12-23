import { Box, Button, Stack, Typography } from "@mui/material";
import { emptyTestrunFilter, testrunListDefaultLimit, type Testrun, type TestrunFilter } from "@qamelot/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { cancelTestrun, deleteTestrun, fetchTestruns } from "../api";
import { DataError } from "../DataError";
import { TestrunCard } from "./TestrunCard";
import { TestrunFilters } from "./TestrunFilters";
import { testrunListQuery, testrunNeedsPoll, testrunPollMs } from "./testrunList";

export function TestrunList({
  projectId,
  canAct,
  canDelete,
  onRerun,
  onOpen,
}: {
  projectId: number;
  canAct: boolean;
  canDelete: boolean;
  onRerun: (run: Testrun) => void;
  onOpen: (run: Testrun) => void;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TestrunFilter>(emptyTestrunFilter);
  const [applied, setApplied] = useState<TestrunFilter>(emptyTestrunFilter);
  const [limit, setLimit] = useState(testrunListDefaultLimit);

  const list = useQuery({
    queryKey: ["testruns", projectId, applied, limit],
    queryFn: () => fetchTestruns(projectId, testrunListQuery(applied, 0, limit)),
    retry: false,
    refetchInterval: (query) => (testrunNeedsPoll(query.state.data?.testruns ?? []) ? testrunPollMs : false),
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["testruns", projectId] });
  }

  function apply(filter: TestrunFilter) {
    setDraft(filter);
    setApplied(filter);
    setLimit(testrunListDefaultLimit);
  }

  const cancel = useMutation({
    mutationFn: (run: Testrun) => cancelTestrun(projectId, run.id),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (run: Testrun) => deleteTestrun(projectId, run.id),
    onSuccess: refresh,
  });

  const runs = list.data?.testruns ?? [];

  return (
    <Stack spacing={1.5}>
      <TestrunFilters
        filter={draft}
        applied={applied}
        loading={list.isFetching}
        onChange={setDraft}
        onSearch={apply}
        onClear={() => apply(emptyTestrunFilter())}
        onClearChip={(field) => {
          const next = { ...applied, [field]: "" };
          apply(next);
        }}
      />
      {list.error ? <DataError message={list.error.message} /> : null}
      <Box sx={{ overflowX: "auto" }}>
        <Stack spacing={1.25}>
          {runs.map((run) => (
            <TestrunCard
              key={run.id}
              run={run}
              filter={applied}
              canAct={canAct}
              canDelete={canDelete}
              onFilter={apply}
              onOpen={onOpen}
              onRerun={onRerun}
              onCancel={(item) => {
                if (window.confirm("This Testrun will be canceled. Are you sure?")) {
                  cancel.mutate(item);
                }
              }}
              onDelete={(item) => {
                if (window.confirm("This Testrun will be deleted. Are you sure?")) {
                  remove.mutate(item);
                }
              }}
            />
          ))}
        </Stack>
      </Box>
      {list.data && runs.length === 0 ? <Typography color="text.secondary">No testruns</Typography> : null}
      {list.data?.hasMore ? (
        <Button onClick={() => setLimit((current) => current + testrunListDefaultLimit)}>
          Load {testrunListDefaultLimit} more test runs
        </Button>
      ) : null}
      {list.data ? (
        <Typography variant="body2" color="text.secondary">
          Test runs loaded: {runs.length}
        </Typography>
      ) : null}
    </Stack>
  );
}
