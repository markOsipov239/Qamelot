import { Box, Button, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { qaResolutions, type BlockedTest, type QaResolution, type TestResultDetail } from "@qamelot/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChartColumn, Lock, LockOpen } from "lucide-react";
import { useState } from "react";

import { blockTest, unblockTest } from "../api";
import { ConfirmDeleteDialog } from "../confirm/ConfirmDeleteDialog";
import { statsHistoryHref } from "../stats/statsView";
import { TestBasketToggle } from "../testruns/TestBasketToggle";
import { ResultBlockDialog } from "./ResultBlockDialog";
import { ResultLockIcon } from "./ResultLockIcon";
import { ResultResolutionLabel } from "./ResultResolutionLabel";
import { resultStatusColor, resultStatusLabel } from "./resultUi";
import { resultShowsReview, testcaseHref } from "./resultView";
import { TestcaseIdChip } from "./TestcaseIdChip";

export function ResultHeader({
  detail,
  covering,
  quarantined,
  canAct,
  projectId,
  onNavigate,
  onReview,
}: {
  detail: TestResultDetail;
  covering: BlockedTest[];
  quarantined: boolean;
  canAct: boolean;
  projectId: number;
  onNavigate: (href: string) => void;
  onReview: (resolution: QaResolution) => void;
}) {
  const queryClient = useQueryClient();
  const [blocking, setBlocking] = useState(false);
  const [confirmUnblock, setConfirmUnblock] = useState(false);
  const block = useMutation({
    mutationFn: (input: { tmsTask: string; comment: string }) =>
      blockTest(projectId, {
        fullName: detail.fullName,
        testcaseId: detail.testcaseId,
        tmsTask: input.tmsTask,
        comment: input.comment,
        branchFilter: "",
        team: "",
        allowTrialRuns: false,
      }),
    onSuccess: async () => {
      setBlocking(false);
      await queryClient.invalidateQueries({ queryKey: ["blocked-tests", projectId] });
      await queryClient.invalidateQueries({ queryKey: ["testrun-results", projectId] });
    },
  });
  const unblock = useMutation({
    mutationFn: async () => {
      for (const test of covering) {
        await unblockTest(projectId, test.id);
      }
    },
    onSuccess: async () => {
      setConfirmUnblock(false);
      await queryClient.invalidateQueries({ queryKey: ["blocked-tests", projectId] });
      await queryClient.invalidateQueries({ queryKey: ["testrun-results", projectId] });
    },
  });

  return (
    <Box sx={{ pt: 0.75 }}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start" justifyContent="space-between" useFlexGap flexWrap="wrap">
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ minWidth: 0, flex: 1 }}>
          <TestcaseIdChip
            testcaseId={detail.testcaseId}
            href={testcaseHref(projectId, detail.caseId)}
            onNavigate={onNavigate}
          />
          {quarantined ? <ResultLockIcon size={16} /> : null}
          <Typography variant="h6">{detail.shortName}</Typography>
          <Chip
            size="small"
            label={resultStatusLabel(detail.status)}
            sx={{ bgcolor: resultStatusColor[detail.status], color: "#121417" }}
          />
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ flexShrink: 0 }}>
          {canAct ? <TestBasketToggle projectId={projectId} fullName={detail.fullName} /> : null}
          {resultShowsReview(detail.status) ? (
            <TextField
              select
              size="small"
              label="Resolution"
              value={detail.resolution}
              disabled={!canAct}
              onChange={(event) => onReview(event.target.value as QaResolution)}
              sx={{ minWidth: 210 }}
            >
              {qaResolutions.map((item) => (
                <MenuItem key={item} value={item}>
                  <ResultResolutionLabel resolution={item} />
                </MenuItem>
              ))}
            </TextField>
          ) : null}
          {canAct ? (
            <Button
              size="small"
              startIcon={quarantined ? <LockOpen size={16} aria-hidden /> : <Lock size={16} aria-hidden />}
              onClick={() => (quarantined ? setConfirmUnblock(true) : setBlocking(true))}
            >
              {quarantined ? "Unblock" : "Block"}
            </Button>
          ) : null}
          <Button
            size="small"
            startIcon={<ChartColumn size={16} aria-hidden />}
            onClick={() => onNavigate(statsHistoryHref(projectId, detail.testcaseId, detail.fullName))}
          >
            Stats
          </Button>
        </Stack>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {detail.fullName}
      </Typography>
      <ResultBlockDialog
        open={blocking}
        fullName={detail.fullName}
        pending={block.isPending}
        error={block.error?.message ?? null}
        onCancel={() => setBlocking(false)}
        onSubmit={(input) => block.mutate(input)}
      />
      <ConfirmDeleteDialog
        open={confirmUnblock}
        title="Unblock test"
        message={`Unblock ${detail.fullName}?`}
        confirmLabel="Unblock"
        pending={unblock.isPending}
        onCancel={() => setConfirmUnblock(false)}
        onConfirm={() => unblock.mutate()}
      />
    </Box>
  );
}
