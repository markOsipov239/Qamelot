import { Alert, Box, Button, Checkbox, FormControlLabel, FormGroup, Menu, Stack, Tab, Tabs, Typography } from "@mui/material";
import { projectAutoTestExportFieldLabels, type ProjectAutoTestExportField, type QaResolution, type TestResultDetail } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";

import { fetchBlockedTests } from "../api";
import { ResultAttachmentsPanel } from "./ResultAttachmentsPanel";
import { ResultDiscussionPanel } from "./ResultDiscussionPanel";
import { ResultHeader } from "./ResultHeader";
import { ResultMetaRow } from "./ResultMetaRow";
import { ResultQuarantinePanel } from "./ResultQuarantinePanel";
import { ResultStepsLogs } from "./ResultStepsLogs";
import { resultPanelAttachments, resultPanelLogs } from "./attachmentPreview";
import {
  blockedTestsForResult,
  defaultRetryAttempt,
  findStepLogLine,
  numberedSteps,
  orderedRetries,
  readResultStepsHeight,
  resultIsQuarantined,
  resultStepsHeightKey,
  resultStepsHeightMin,
  stepsPanelHeightAfterDrag,
} from "./resultView";
import { StatusHistoryPanel } from "./StatusHistoryPanel";

export function ResultDetail({
  detail,
  canAct,
  projectId,
  onNavigate,
  onReview,
  onComment,
  requestedAttempt,
  onAttemptChange,
  autoExportEnabled,
  autoExportFields,
  canExportTestcase,
  exportPending,
  exportError,
  onExportTestcase,
}: {
  detail: TestResultDetail;
  canAct: boolean;
  projectId: number;
  onNavigate: (href: string) => void;
  onReview: (resolution: QaResolution) => void;
  onComment: (body: string) => void;
  requestedAttempt?: number;
  onAttemptChange?: (attempt: number) => void;
  autoExportEnabled: boolean;
  autoExportFields: ProjectAutoTestExportField[];
  canExportTestcase: boolean;
  exportPending: boolean;
  exportError?: string;
  onExportTestcase: (attempt: number, fields: ProjectAutoTestExportField[]) => void;
}) {
  const retries = useMemo(() => orderedRetries(detail.retries), [detail.retries]);
  const [localAttempt, setAttempt] = useState(() => defaultRetryAttempt(detail.retries));
  const attempt = requestedAttempt ?? localAttempt;
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [selectedLogLine, setSelectedLogLine] = useState<number | null>(null);
  const [logText, setLogText] = useState("");
  const stepsWrapRef = useRef<HTMLDivElement | null>(null);
  const [heldStepsHeight, setHeldStepsHeight] = useState<number | null>(null);
  const [stepsHeight, setStepsHeight] = useState<number | null>(() =>
    readResultStepsHeight(localStorage, resultStepsHeightKey),
  );
  const [resizingSteps, setResizingSteps] = useState(false);
  const attachmentsOpenRef = useRef(false);
  const quarantineOpenRef = useRef(false);
  const discussionOpenRef = useRef(false);
  const retry = retries.find((item) => item.attempt === attempt) ?? retries[retries.length - 1];
  const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
  const selectableExportFields = autoExportFields.filter((field) =>
    ["title", "steps", "tags", "automationStatus", "automatedTestName"].includes(field),
  );
  const [selectedExportFields, setSelectedExportFields] = useState<ProjectAutoTestExportField[]>(selectableExportFields);
  const logs = resultPanelLogs(retry?.attachments ?? []);
  const files = resultPanelAttachments(retry?.attachments ?? []);
  const steps = numberedSteps(retry?.steps ?? []);
  const lockedStepsHeight = heldStepsHeight ?? stepsHeight;
  const blocked = useQuery({
    queryKey: ["blocked-tests", projectId],
    queryFn: () => fetchBlockedTests(projectId),
  });
  const covering = useMemo(
    () => blockedTestsForResult(blocked.data ?? [], detail),
    [blocked.data, detail],
  );
  const quarantined = resultIsQuarantined(blocked.data ?? [], detail);

  useEffect(() => {
    setAttempt(defaultRetryAttempt(detail.retries));
    setSelectedStepId(null);
    setSelectedLogLine(null);
    setLogText("");
    setHeldStepsHeight(null);
    attachmentsOpenRef.current = false;
    quarantineOpenRef.current = false;
    discussionOpenRef.current = false;
  }, [detail.id, detail.retries]);

  useEffect(() => setSelectedExportFields(selectableExportFields), [detail.id, autoExportFields.join("|")]);

  useEffect(() => {
    setSelectedStepId(null);
    setSelectedLogLine(null);
    setLogText("");
    setHeldStepsHeight(null);
    attachmentsOpenRef.current = false;
    quarantineOpenRef.current = false;
    discussionOpenRef.current = false;
  }, [attempt]);

  useEffect(() => {
    if (!selectedStepId || !logText || selectedLogLine != null) {
      return;
    }
    setSelectedLogLine(findStepLogLine(logText, selectedStepId, null));
  }, [logText, selectedStepId, selectedLogLine]);

  useEffect(() => {
    if (stepsHeight != null) {
      localStorage.setItem(resultStepsHeightKey, String(stepsHeight));
    }
  }, [stepsHeight]);

  function startStepsHeightResize(event: { clientY: number; preventDefault: () => void }) {
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = Math.round(
      stepsWrapRef.current?.getBoundingClientRect().height ?? lockedStepsHeight ?? resultStepsHeightMin,
    );
    setResizingSteps(true);
    function onMove(moveEvent: MouseEvent) {
      const next = stepsPanelHeightAfterDrag(startHeight, startY, moveEvent.clientY);
      setStepsHeight(next);
      if (heldStepsHeight != null) {
        setHeldStepsHeight(next);
      }
    }
    function onUp() {
      setResizingSteps(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  return (
    <Stack spacing={2.5} sx={{ minWidth: 0, flex: 1, minHeight: 0, overflow: "auto" }}>
      <ResultHeader
        detail={detail}
        covering={covering}
        quarantined={quarantined}
        canAct={canAct}
        projectId={projectId}
        onNavigate={onNavigate}
        onReview={onReview}
      />
      {autoExportEnabled && detail.caseId && detail.status === "FAILURE" && !detail.testcaseExportedAt ? (
        <Alert severity="warning" action={canExportTestcase ? <Button color="inherit" size="small" onClick={(event: MouseEvent<HTMLElement>) => setExportAnchor(event.currentTarget)}>Export manually</Button> : undefined}>
          Automated test data is not synchronized with this testcase.
        </Alert>
      ) : null}
      {autoExportEnabled && detail.testcaseExportedAt ? <Typography variant="caption" color="text.secondary">
        Automated test data exported to testcase.
      </Typography> : null}
      <Menu anchorEl={exportAnchor} open={Boolean(exportAnchor)} onClose={() => setExportAnchor(null)}>
        <Stack spacing={0.75} sx={{ px: 2, py: 1.25, minWidth: 250 }}>
          <Typography variant="subtitle2">Fields to export</Typography>
          <FormGroup>
            {selectableExportFields.map((field) => <FormControlLabel key={field} control={<Checkbox size="small"
              checked={selectedExportFields.includes(field)} onChange={(_, checked) => setSelectedExportFields((current) =>
                checked ? [...current, field] : current.filter((value) => value !== field))} />}
              label={projectAutoTestExportFieldLabels[field]} />)}
          </FormGroup>
          {exportError && <Typography variant="caption" color="error">{exportError}</Typography>}
          <Button size="small" variant="contained" disabled={!selectedExportFields.length || exportPending}
            onClick={() => { setExportAnchor(null); onExportTestcase(attempt, selectedExportFields); }}>
            {exportPending ? "Exporting…" : "Export selected fields"}
          </Button>
        </Stack>
      </Menu>
      {retries.length > 0 ? (
        <Tabs value={retry?.attempt ?? 1} onChange={(_event, value: number) => {
          setAttempt(value);
          onAttemptChange?.(value);
        }} variant="scrollable">
          {retries.map((item) => (
            <Tab key={item.attempt} value={item.attempt} label={`Try ${item.attempt}`} />
          ))}
        </Tabs>
      ) : null}
      {retry ? (
        <Stack spacing={1.5} sx={{ flexShrink: 0 }}>
          <StatusHistoryPanel retry={retry} />
          {retry.message ? (
            <Box component="pre" sx={{ m: 0, p: 1, bgcolor: "background.default", overflow: "auto", fontSize: 12 }}>
              {retry.message}
            </Box>
          ) : null}
          <ResultMetaRow runner={retry.runner} thread={retry.thread} durationMs={retry.durationMs} />
          <Box
            ref={stepsWrapRef}
            sx={{
              pt: 2,
              flex: "0 0 auto",
              height: lockedStepsHeight ?? resultStepsHeightMin,
              minHeight: resultStepsHeightMin,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <ResultStepsLogs
              steps={steps}
              selectedStepId={selectedStepId}
              onSelectStep={(step) => {
                const next = findStepLogLine(logText, step.id, selectedStepId === step.id ? selectedLogLine : null);
                setSelectedStepId(step.id);
                setSelectedLogLine(next);
              }}
              logs={logs}
              projectId={projectId}
              selectedLogLine={selectedLogLine}
              onLogText={setLogText}
              resetKey={`${detail.id}:${retry.attempt}`}
            />
            <Box
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize steps and logs"
              onMouseDown={startStepsHeightResize}
              sx={{
                height: 4,
                mt: 0.5,
                cursor: "ns-resize",
                flexShrink: 0,
                bgcolor: resizingSteps ? "primary.main" : "divider",
                opacity: resizingSteps ? 0.7 : 0.45,
                "&:hover": { opacity: 0.8, bgcolor: "primary.main" },
              }}
            />
          </Box>
          <ResultAttachmentsPanel
            projectId={projectId}
            files={files}
            resetKey={`${detail.id}:${retry.attempt}`}
            onOpenChange={(open) => {
              attachmentsOpenRef.current = open;
              holdOrReleaseStepsHeight(
                open || quarantineOpenRef.current || discussionOpenRef.current,
                stepsWrapRef.current,
                setHeldStepsHeight,
              );
            }}
          />
        </Stack>
      ) : (
        <Typography color="text.secondary">No tries yet</Typography>
      )}
      <ResultQuarantinePanel
        projectId={projectId}
        detail={detail}
        onOpenChange={(open) => {
          quarantineOpenRef.current = open;
          holdOrReleaseStepsHeight(
            open || attachmentsOpenRef.current || discussionOpenRef.current,
            stepsWrapRef.current,
            setHeldStepsHeight,
          );
        }}
      />
      <ResultDiscussionPanel
        comments={detail.comments}
        canAct={canAct}
        resetKey={detail.id}
        onComment={onComment}
        onNavigate={onNavigate}
        onOpenChange={(open) => {
          discussionOpenRef.current = open;
          holdOrReleaseStepsHeight(
            open || attachmentsOpenRef.current || quarantineOpenRef.current,
            stepsWrapRef.current,
            setHeldStepsHeight,
          );
        }}
      />
    </Stack>
  );
}

function holdOrReleaseStepsHeight(
  hold: boolean,
  wrap: HTMLDivElement | null,
  setHeldStepsHeight: (height: number | null) => void,
) {
  if (!hold) {
    setHeldStepsHeight(null);
    return;
  }
  const height = wrap?.getBoundingClientRect().height;
  if (height) {
    setHeldStepsHeight(Math.max(resultStepsHeightMin, Math.round(height)));
  }
}
